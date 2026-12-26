import { HIGH_PERFORMANCE_ROI } from '../constants/campaigns.js';
import { ApiError } from '../services/apiClient.js';
import { addDays, getPreviousRange, getToday, listDays } from '../utils/dates.js';
import { createDemoData, DEMO_SOURCES, DEMO_USERS } from './demoData.js';
import { calculateMetrics, compareMetrics, sumStatistics } from './metrics.js';

/*
 * TEMPORARY. This file plays the role of the backend until Phase 5. Every function
 * is named after a future endpoint and resolves with the same data. Changes live in
 * memory, so reloading the page restores the original campaigns.
 */

export const DEMO_ACCOUNT = { email: DEMO_USERS[0].email, password: 'underdemo' };
let demoData = createDemoData();

/** For tests: starts again from clean data. */
export function resetDemoData(now) {
  demoData = createDemoData(now);
}

/**
 * Add ?demo=loading, ?demo=error or ?demo=empty to the address to look at these
 * states without breaking anything.
 */
async function simulateState() {
  const state = new URLSearchParams(window.location.search).get('demo');

  if (state === 'loading') {
    await new Promise(() => {});
  }
  if (state === 'error') {
    throw new ApiError('API_UNREACHABLE', 'The API did not return a valid response');
  }
  return state;
}

function groupStatisticsByCampaign({ from, to }) {
  const groups = Map.groupBy(
    demoData.statistics.filter((row) => row.date >= from && row.date <= to),
    (row) => row.campaignId,
  );
  return (campaignId) => groups.get(campaignId) ?? [];
}

function matchesFilters(campaign, { sourceId, userId, country, vertical, search }) {
  const text =
    `${campaign.name} CMP-${String(campaign.id).padStart(5, '0')}`.toLowerCase();

  return (
    (!sourceId || campaign.trafficSourceId === Number(sourceId)) &&
    (!userId || campaign.assignedUserId === Number(userId)) &&
    (!country || campaign.countryCode === country) &&
    (!vertical || campaign.vertical === vertical) &&
    (!search || text.includes(search.trim().toLowerCase()))
  );
}

function getStatisticsFor(campaigns, range) {
  const getRows = groupStatisticsByCampaign(range);
  return campaigns.flatMap((campaign) => getRows(campaign.id));
}

function toCampaignResponse(campaign, rows) {
  return {
    id: campaign.id,
    name: campaign.name,
    status: campaign.status,
    trafficSource: pickIdAndName(DEMO_SOURCES, campaign.trafficSourceId, 'name'),
    assignedUser: pickIdAndName(DEMO_USERS, campaign.assignedUserId, 'fullName'),
    countryCode: campaign.countryCode,
    vertical: campaign.vertical,
    dailyBudget: (campaign.dailyBudgetCents / 100).toFixed(2),
    createdAt: campaign.createdAt,
    ...calculateMetrics(sumStatistics(rows)),
  };
}

function pickIdAndName(list, id, nameField) {
  const item = list.find((candidate) => candidate.id === id);
  return { id, name: item[nameField] };
}

// ---------- Authentication ----------

/** POST /auth/login */
export async function login({ email, password }) {
  const isCorrect =
    email.trim().toLowerCase() === DEMO_ACCOUNT.email &&
    password === DEMO_ACCOUNT.password;

  if (!isCorrect) {
    throw new ApiError('INVALID_CREDENTIALS', 'Email or password is incorrect');
  }
  return DEMO_USERS[0];
}

/** GET /auth/me. Always the demo administrator: there are no real sessions yet. */
export async function getCurrentUser() {
  return DEMO_USERS[0];
}

// ---------- Dashboard ----------

/** GET /dashboard/summary */
export async function getDashboardSummary({ from, to, ...filters }) {
  await simulateState();
  const campaigns = demoData.campaigns.filter((item) => matchesFilters(item, filters));
  const previousRange = getPreviousRange({ from, to });

  const totals = sumStatistics(getStatisticsFor(campaigns, { from, to }));
  const previousRows = getStatisticsFor(campaigns, previousRange);
  const current = calculateMetrics(totals);
  const previous = calculateMetrics(sumStatistics(previousRows));

  // Comparing with days for which there is no history would show a false growth.
  const hasFullHistory = previousRange.from >= addDays(getToday(), -89);

  return {
    current,
    previousRange,
    changes: hasFullHistory ? compareMetrics(current, previous) : null,
    activeCampaigns: campaigns.filter((item) => item.status === 'active').length,
  };
}

/** GET /dashboard/chart */
export async function getDashboardChart({ from, to, ...filters }) {
  const state = await simulateState();
  const campaigns = demoData.campaigns.filter((item) => matchesFilters(item, filters));
  const rows = getStatisticsFor(campaigns, { from, to });

  if (rows.length === 0 || state === 'empty') {
    return [];
  }
  const rowsByDate = Map.groupBy(rows, (row) => row.date);

  return listDays({ from, to }).map((date) => ({
    date,
    ...calculateMetrics(sumStatistics(rowsByDate.get(date) ?? [])),
  }));
}

/** GET /dashboard/sources */
export async function getSourceDistribution({ from, to, ...filters }) {
  const state = await simulateState();
  const campaigns = demoData.campaigns.filter((item) => matchesFilters(item, filters));
  const totals = sumStatistics(getStatisticsFor(campaigns, { from, to }));

  if (totals.spendCents === 0 || state === 'empty') {
    return [];
  }

  return DEMO_SOURCES.map((source) => {
    const sourceCampaigns = campaigns.filter(
      (item) => item.trafficSourceId === source.id,
    );
    const sourceTotals = sumStatistics(getStatisticsFor(sourceCampaigns, { from, to }));

    return {
      id: source.id,
      name: source.name,
      spendShare: (sourceTotals.spendCents / totals.spendCents) * 100,
      ...calculateMetrics(sourceTotals),
    };
  })
    .filter((source) => source.spendShare > 0)
    .sort((a, b) => b.spendShare - a.spendShare);
}

// ---------- Campaigns ----------

/** How to read the value of a column that is not a plain field of the row. */
const SORT_VALUES = {
  trafficSource: (row) => row.trafficSource.name,
  assignedUser: (row) => row.assignedUser.name,
  spend: (row) => Number(row.spend),
  revenue: (row) => Number(row.revenue),
  profit: (row) => Number(row.profit),
  dailyBudget: (row) => Number(row.dailyBudget),
  cpa: (row) => row.cpa && Number(row.cpa),
  cpc: (row) => row.cpc && Number(row.cpc),
};

function sortRows(rows, sort, order) {
  const getValue = SORT_VALUES[sort] ?? ((row) => row[sort]);
  const direction = order === 'asc' ? 1 : -1;

  return rows.toSorted((a, b) => {
    const left = getValue(a);
    const right = getValue(b);

    // Rows without a value stay at the end in both directions.
    if (left === null || right === null) {
      return (left === null) - (right === null) || a.id - b.id;
    }
    const difference =
      typeof left === 'string' ? left.localeCompare(right) : Math.sign(left - right);
    return difference * direction || a.id - b.id;
  });
}

function matchesPerformance(row, performance) {
  if (performance === 'high') return row.roi !== null && row.roi >= HIGH_PERFORMANCE_ROI;
  if (performance === 'low') return row.roi !== null && row.roi < 0;
  return true;
}

function countStatuses(rows) {
  const counts = { all: rows.length };
  for (const row of rows) {
    counts[row.status] = (counts[row.status] ?? 0) + 1;
  }
  return counts;
}

/** GET /campaigns. limit: null returns every matching row, for the CSV export. */
export async function listCampaigns(query) {
  const state = await simulateState();
  const { from, to, status, performance, sort = 'spend', order = 'desc' } = query;
  const { page = 1, limit = 20 } = query;
  const getRows = groupStatisticsByCampaign({ from, to });

  const matching = (state === 'empty' ? [] : demoData.campaigns)
    .filter((campaign) => matchesFilters(campaign, query))
    .map((campaign) => toCampaignResponse(campaign, getRows(campaign.id)))
    .filter((row) => matchesPerformance(row, performance));
  const rows = matching.filter((row) => !status || row.status === status);

  const lastPage = limit ? Math.max(1, Math.ceil(rows.length / limit)) : 1;
  const currentPage = Math.min(page, lastPage);
  const start = limit ? (currentPage - 1) * limit : 0;

  return {
    data: sortRows(rows, sort, order).slice(start, limit ? start + limit : undefined),
    meta: {
      page: currentPage,
      limit,
      total: rows.length,
      statusCounts: countStatuses(matching),
    },
  };
}

function findCampaign(id) {
  const campaign = demoData.campaigns.find((item) => item.id === id);

  if (!campaign) {
    throw new ApiError('NOT_FOUND', 'Campaign not found');
  }
  return campaign;
}

/** Turns the fields of the form into the fields of the stored campaign. */
function toStoredFields(input) {
  return {
    name: input.name.trim(),
    status: input.status,
    trafficSourceId: Number(input.trafficSourceId),
    assignedUserId: Number(input.assignedUserId),
    countryCode: input.countryCode,
    vertical: input.vertical,
    dailyBudgetCents: Math.round(Number(input.dailyBudget) * 100),
  };
}

function addCampaign(fields) {
  const id = Math.max(...demoData.campaigns.map((item) => item.id)) + 1;
  const campaign = { ...fields, id, createdAt: getToday() };

  demoData.campaigns.push(campaign);
  return toCampaignResponse(campaign, []);
}

/** POST /campaigns */
export async function createCampaign(input) {
  return addCampaign(toStoredFields(input));
}

/** PATCH /campaigns/:id */
export async function updateCampaign(id, input) {
  Object.assign(findCampaign(id), toStoredFields(input));
}

/** PATCH /campaigns/:id with the status field only */
export async function setCampaignStatus(id, status) {
  findCampaign(id).status = status;
}

/** POST /campaigns/:id/duplicate. The copy is a draft without statistics. */
export async function duplicateCampaign(id) {
  const campaign = findCampaign(id);
  return addCampaign({ ...campaign, name: `${campaign.name} (copy)`, status: 'draft' });
}

/** POST /campaigns/bulk-archive, also used for one campaign */
export async function archiveCampaigns(ids) {
  ids.forEach((id) => {
    findCampaign(id).status = 'archived';
  });
}

/** POST /campaigns/:id/restore. Paused, so nothing becomes active by accident. */
export async function restoreCampaign(id) {
  findCampaign(id).status = 'paused';
}

// ---------- Lists ----------

/** GET /traffic-sources and GET /users, reduced to what the filters need */
export async function getFilterOptions() {
  return {
    sources: DEMO_SOURCES.map(({ id, name }) => ({ value: String(id), label: name })),
    buyers: DEMO_USERS.filter((user) => user.role === 'media_buyer').map((user) => ({
      value: String(user.id),
      label: user.fullName,
    })),
  };
}

/** GET /notifications: active campaigns that lost the most money yesterday */
export async function listNotifications() {
  const yesterday = addDays(getToday(), -1);
  const { data } = await listCampaigns({
    from: yesterday,
    to: yesterday,
    status: 'active',
    performance: 'low',
    sort: 'profit',
    order: 'asc',
    limit: 5,
  });

  return data.map((campaign) => ({
    id: `negative_profit:${campaign.id}:${yesterday}`,
    campaignId: campaign.id,
    title: 'Negative profit',
    campaignName: campaign.name,
    profit: campaign.profit,
    date: yesterday,
  }));
}

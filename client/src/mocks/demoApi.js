import { HIGH_PERFORMANCE_ROI } from '../constants/campaigns.js';
import { ApiError } from '../services/apiClient.js';
import { addDays, getPreviousRange, getToday, listDays } from '../utils/dates.js';
import {
  findById,
  getRowsFor,
  groupByCampaign,
  logActivity,
  getNextId,
  matchesFilters,
  paginate,
  pickIdAndName,
  simulateState,
  sortRows,
  store,
} from './demoStore.js';
import { calculateMetrics, compareMetrics, sumStatistics } from './metrics.js';

/* TEMPORARY backend: login, dashboard and campaigns. See demoStore.js. */

export const DEMO_ACCOUNT = { email: 'demo@undercore.example', password: 'underdemo' };

export function toCampaignResponse(campaign, rows) {
  return {
    id: campaign.id,
    name: campaign.name,
    status: campaign.status,
    trafficSource: pickIdAndName(store.sources, campaign.trafficSourceId, 'name'),
    assignedUser: pickIdAndName(store.users, campaign.assignedUserId, 'fullName'),
    countryCode: campaign.countryCode,
    vertical: campaign.vertical,
    dailyBudget: (campaign.dailyBudgetCents / 100).toFixed(2),
    createdAt: campaign.createdAt,
    ...calculateMetrics(sumStatistics(rows)),
  };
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
  return { ...store.users[0] };
}

/** GET /auth/me. Always the demo administrator: there are no real sessions yet. */
export async function getCurrentUser() {
  return { ...store.users[0] };
}

// ---------- Dashboard ----------

/** GET /dashboard/summary */
export async function getDashboardSummary({ from, to, ...filters }) {
  await simulateState();
  const campaigns = store.campaigns.filter((item) => matchesFilters(item, filters));
  const previousRange = getPreviousRange({ from, to });

  const totals = sumStatistics(getRowsFor(campaigns, { from, to }));
  const previousRows = getRowsFor(campaigns, previousRange);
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
  const campaigns = store.campaigns.filter((item) => matchesFilters(item, filters));
  const rows = getRowsFor(campaigns, { from, to });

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
  const campaigns = store.campaigns.filter((item) => matchesFilters(item, filters));
  const totals = sumStatistics(getRowsFor(campaigns, { from, to }));

  if (totals.spendCents === 0 || state === 'empty') {
    return [];
  }

  return store.sources
    .map((source) => {
      const sourceCampaigns = campaigns.filter(
        (item) => item.trafficSourceId === source.id,
      );
      const sourceTotals = sumStatistics(getRowsFor(sourceCampaigns, { from, to }));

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
  const getRows = groupByCampaign({ from, to });

  const matching = (state === 'empty' ? [] : store.campaigns)
    .filter((campaign) => matchesFilters(campaign, query))
    .map((campaign) => toCampaignResponse(campaign, getRows(campaign.id)))
    .filter((row) => matchesPerformance(row, performance));
  const rows = matching.filter((row) => !status || row.status === status);

  const sorted = sortRows(rows, sort, order);
  const { data, meta } = paginate(sorted, page, limit ?? Math.max(1, sorted.length));

  return { data, meta: { ...meta, statusCounts: countStatuses(matching) } };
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

function logCampaign(action, campaign, details) {
  logActivity(action, 'campaign', campaign, details);
}

function addCampaign(fields, details) {
  const campaign = { ...fields, id: getNextId(store.campaigns), createdAt: getToday() };

  store.campaigns.push(campaign);
  logCampaign('created', campaign, details);
  return toCampaignResponse(campaign, []);
}

/** POST /campaigns */
export async function createCampaign(input) {
  return addCampaign(toStoredFields(input));
}

/** PATCH /campaigns/:id */
export async function updateCampaign(id, input) {
  const campaign = findById(store.campaigns, id);
  Object.assign(campaign, toStoredFields(input));
  logCampaign('updated', campaign);
}

/** PATCH /campaigns/:id with the status field only */
export async function setCampaignStatus(id, status) {
  const campaign = findById(store.campaigns, id);
  campaign.status = status;
  logCampaign('changed status', campaign, `New status: ${status}`);
}

/** POST /campaigns/:id/duplicate. The copy is a draft without statistics. */
export async function duplicateCampaign(id) {
  const campaign = findById(store.campaigns, id);
  return addCampaign(
    { ...campaign, name: `${campaign.name} (copy)`, status: 'draft' },
    `Copy of ${campaign.name}`,
  );
}

/** POST /campaigns/bulk-archive, also used for one campaign */
export async function archiveCampaigns(ids) {
  for (const id of ids) {
    const campaign = findById(store.campaigns, id);
    campaign.status = 'archived';
    logCampaign('archived', campaign);
  }
}

/** POST /campaigns/:id/restore. Paused, so nothing becomes active by accident. */
export async function restoreCampaign(id) {
  const campaign = findById(store.campaigns, id);
  campaign.status = 'paused';
  logCampaign('restored', campaign);
}

// ---------- Lists ----------

/** GET /traffic-sources and GET /users, reduced to what the filters need */
export async function getFilterOptions() {
  return {
    sources: store.sources.map(({ id, name, archivedAt }) => ({
      value: String(id),
      label: archivedAt ? `${name} (archived)` : name,
    })),
    buyers: store.users
      .filter((user) => user.role === 'media_buyer')
      .map((user) => ({
        value: String(user.id),
        label: user.isActive ? user.fullName : `${user.fullName} (inactive)`,
      })),
  };
}

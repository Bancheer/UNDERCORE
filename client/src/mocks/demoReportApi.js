import {
  addDays,
  getPreviousRange,
  getToday,
  HISTORY_DAYS,
  listDays,
} from '../utils/dates.js';
import {
  findById,
  getRowsFor,
  matchesFilters,
  simulateState,
  sortRows,
  store,
} from './demoStore.js';
import { calculateMetrics, compareMetrics, sumStatistics } from './metrics.js';

/* TEMPORARY backend: reports and analytics. See demoStore.js. */

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** 0 is Monday and 6 is Sunday. */
function getWeekday(date) {
  return (new Date(date).getUTCDay() + 6) % 7;
}

/** The Monday of the week that contains this day. */
function getWeekStart(date) {
  return addDays(date, -getWeekday(date));
}

/**
 * For every way of grouping: which group a daily row belongs to and how it is named.
 * In SQL this is the GROUP BY expression.
 */
const DIMENSIONS = {
  campaign: (row, campaign) => [campaign.id, campaign.name],
  source: (row, campaign) => [
    campaign.trafficSourceId,
    findById(store.sources, campaign.trafficSourceId).name,
  ],
  country: (row, campaign) => [campaign.countryCode, campaign.countryCode],
  vertical: (row, campaign) => [campaign.vertical, campaign.vertical],
  buyer: (row, campaign) => [
    campaign.assignedUserId,
    findById(store.users, campaign.assignedUserId).fullName,
  ],
  day: (row) => [row.date, row.date],
  week: (row) => [getWeekStart(row.date), `Week of ${getWeekStart(row.date)}`],
  month: (row) => [`${row.date.slice(0, 7)}-01`, row.date.slice(0, 7)],
  weekday: (row) => {
    const weekday = getWeekday(row.date);
    return [weekday, WEEKDAYS[weekday]];
  },
};

/** Groups with the same key are added up. Ratios come from the sums. */
function groupRows(rows, groupBy) {
  const campaigns = new Map(store.campaigns.map((campaign) => [campaign.id, campaign]));
  const groups = new Map();

  for (const row of rows) {
    const [id, name] = DIMENSIONS[groupBy](row, campaigns.get(row.campaignId));
    const group = groups.get(id) ?? { id, name, rows: [] };
    group.rows.push(row);
    groups.set(id, group);
  }

  return new Map(
    [...groups].map(([id, group]) => [
      id,
      {
        id,
        name: group.name,
        campaigns: new Set(group.rows.map((row) => row.campaignId)).size,
        ...calculateMetrics(sumStatistics(group.rows)),
      },
    ]),
  );
}

function hasHistory(range) {
  return range.from >= addDays(getToday(), 1 - HISTORY_DAYS);
}

/** GET /reports. Each row also gets its changes against the previous period. */
export async function getReport({ from, to, groupBy, sort, order, ...filters }) {
  const state = await simulateState();
  const campaigns =
    state === 'empty'
      ? []
      : store.campaigns.filter((item) => matchesFilters(item, filters));
  const previousRange = getPreviousRange({ from, to });
  const isTime = ['day', 'week', 'month', 'weekday'].includes(groupBy);

  const currentRows = getRowsFor(campaigns, { from, to });
  const previousRows = getRowsFor(campaigns, previousRange);
  const previousGroups = groupRows(previousRows, groupBy);
  const canCompare = hasHistory(previousRange);

  const rows = [...groupRows(currentRows, groupBy).values()].map((row) => {
    // A period such as "December 5" has no pair in the previous period.
    const previous = isTime ? undefined : previousGroups.get(row.id);
    const changes = canCompare && previous ? compareMetrics(row, previous) : {};
    return {
      ...row,
      spendChange: changes.spend ?? null,
      revenueChange: changes.revenue ?? null,
      profitChange: changes.profit ?? null,
    };
  });

  const totals = calculateMetrics(sumStatistics(currentRows));
  const totalChanges = canCompare
    ? compareMetrics(totals, calculateMetrics(sumStatistics(previousRows)))
    : {};

  return {
    groupBy,
    rows: sortRows(rows, sort ?? 'profit', order ?? 'desc'),
    totals: {
      ...totals,
      campaigns: new Set(currentRows.map((row) => row.campaignId)).size,
      spendChange: totalChanges.spend ?? null,
      revenueChange: totalChanges.revenue ?? null,
      profitChange: totalChanges.profit ?? null,
    },
  };
}

/** GET /analytics/trend: every day of the period next to the same day before it. */
export async function getTrend({ from, to, ...filters }) {
  const state = await simulateState();
  const campaigns = store.campaigns.filter((item) => matchesFilters(item, filters));
  const previousRange = getPreviousRange({ from, to });
  const currentRows = getRowsFor(campaigns, { from, to });

  if (currentRows.length === 0 || state === 'empty') {
    return { days: [], previousRange };
  }

  const current = groupRows(currentRows, 'day');
  const previous = groupRows(getRowsFor(campaigns, previousRange), 'day');
  const previousDays = listDays(previousRange);
  const noStatistics = calculateMetrics(sumStatistics([]));

  return {
    previousRange: hasHistory(previousRange) ? previousRange : null,
    days: listDays({ from, to }).map((date, index) => ({
      date,
      current: current.get(date) ?? noStatistics,
      previous: hasHistory(previousRange)
        ? (previous.get(previousDays[index]) ?? noStatistics)
        : null,
    })),
  };
}

import { listCampaigns } from '../repositories/campaignRepository.js';
import {
  countActiveCampaigns,
  getDailyTotals,
  getFirstStatisticsDate,
  getTotals,
} from '../repositories/dashboardRepository.js';
import { getPreviousRange } from '../utils/dates.js';
import { compareMetrics } from './compareMetrics.js';

/** Comparing with days before the first record would show a false growth. */
export async function hasFullHistory(range) {
  const firstDate = await getFirstStatisticsDate();
  return firstDate !== null && firstDate <= range.from;
}

/** Totals of the period and their changes against the period before it. */
export async function getSummary(filters) {
  const previousRange = getPreviousRange(filters);

  // The queries do not depend on each other, so they run at the same time
  const [current, previous, activeCampaigns, canCompare] = await Promise.all([
    getTotals(filters),
    getTotals({ ...filters, ...previousRange }),
    countActiveCampaigns(filters),
    hasFullHistory(previousRange),
  ]);

  return {
    current,
    previousRange,
    changes: canCompare ? compareMetrics(current, previous) : null,
    activeCampaigns,
  };
}

/**
 * Every day of the period next to the day at the same place in the period before it.
 * previousRange is null when there is no full history to compare with.
 */
export async function getTrend(filters) {
  const previousRange = getPreviousRange(filters);
  const canCompare = await hasFullHistory(previousRange);
  const [current, previous] = await Promise.all([
    getDailyTotals(filters),
    canCompare ? getDailyTotals({ ...filters, ...previousRange }) : [],
  ]);

  return {
    previousRange: canCompare ? previousRange : null,
    days: current.map((day, index) => ({
      date: day.date,
      current: day,
      previous: previous[index] ?? null,
    })),
  };
}

/** The best (desc) or the worst (asc) campaigns by profit. */
export function getTopCampaigns(filters) {
  // A campaign without statistics has zero profit, but it is not a result
  return listCampaigns({ ...filters, sort: 'profit', hasStatistics: true });
}

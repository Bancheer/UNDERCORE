import { listCampaigns } from '../repositories/campaignRepository.js';
import {
  countActiveCampaigns,
  getFirstStatisticsDate,
  getTotals,
} from '../repositories/dashboardRepository.js';
import { getPreviousRange } from '../utils/dates.js';
import { compareMetrics } from './compareMetrics.js';

/** Totals of the period and their changes against the period before it. */
export async function getSummary(filters) {
  const previousRange = getPreviousRange(filters);

  // The queries do not depend on each other, so they run at the same time
  const [current, previous, activeCampaigns, firstDate] = await Promise.all([
    getTotals(filters),
    getTotals({ ...filters, ...previousRange }),
    countActiveCampaigns(filters),
    getFirstStatisticsDate(),
  ]);

  // Comparing with days before the first record would show a false growth
  const hasFullHistory = firstDate !== null && firstDate <= previousRange.from;

  return {
    current,
    previousRange,
    changes: hasFullHistory ? compareMetrics(current, previous) : null,
    activeCampaigns,
  };
}

/** The best (desc) or the worst (asc) campaigns by profit. */
export function getTopCampaigns(filters) {
  // A campaign without statistics has zero profit, but it is not a result
  return listCampaigns({ ...filters, sort: 'profit', hasStatistics: true });
}

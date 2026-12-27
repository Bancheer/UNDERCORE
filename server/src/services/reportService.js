import {
  countCampaignsWithStatistics,
  getTotals,
} from '../repositories/dashboardRepository.js';
import { getReportRows, isTimeGroup } from '../repositories/reportRepository.js';
import { buildCsv } from '../utils/csv.js';
import { getPreviousRange } from '../utils/dates.js';
import { compareMetrics } from './compareMetrics.js';
import { hasFullHistory } from './dashboardService.js';

/** Column titles of the CSV file. The keys are the fields of a report row. */
const LABELS = {
  campaigns: 'Campaigns',
  spend: 'Spend',
  spendChange: 'Spend change, %',
  revenue: 'Revenue',
  revenueChange: 'Revenue change, %',
  profit: 'Profit',
  profitChange: 'Profit change, %',
  roi: 'ROI, %',
  roas: 'ROAS',
  impressions: 'Impressions',
  clicks: 'Clicks',
  conversions: 'Conversions',
  conversionRate: 'CR, %',
  ctr: 'CTR, %',
  cpa: 'CPA',
  cpc: 'CPC',
};
export const REPORT_COLUMNS = Object.keys(LABELS);

async function getReportTotals(filters, previousRange) {
  const [current, campaigns, previous] = await Promise.all([
    getTotals(filters),
    countCampaignsWithStatistics(filters),
    previousRange && getTotals({ ...filters, ...previousRange }),
  ]);
  const changes = previous && compareMetrics(current, previous);

  return {
    campaigns,
    ...current,
    spendChange: changes?.spend ?? null,
    revenueChange: changes?.revenue ?? null,
    profitChange: changes?.profit ?? null,
  };
}

/**
 * Rows and their total. The total is calculated from the daily data and not from the rows:
 * one campaign can be in several rows, and ratios cannot be added up.
 */
export async function getReport({ groupBy, sort, order, ...filters }) {
  const range = getPreviousRange(filters);
  const previousRange = (await hasFullHistory(range)) ? range : null;

  const [rows, totals] = await Promise.all([
    getReportRows({
      ...filters,
      groupBy,
      sort,
      order,
      // "December 5" has no pair in the previous period
      previousRange: isTimeGroup(groupBy) ? null : previousRange,
    }),
    getReportTotals(filters, previousRange),
  ]);
  return { groupBy, previousRange, rows, totals };
}

/** The same report as a file. columns: keys of LABELS in the order of the table. */
export async function exportReport({ columns = REPORT_COLUMNS, ...query }) {
  const { rows, totals } = await getReport(query);

  return buildCsv(
    [
      { label: 'Name', getValue: (row) => row.name },
      ...columns.map((key) => ({ label: LABELS[key], getValue: (row) => row[key] })),
    ],
    [...rows, { ...totals, name: 'Total' }],
  );
}

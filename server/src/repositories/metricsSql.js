/*
 * All financial formulas of the backend. Every query takes them from here, so ROI
 * cannot be calculated in two different ways on two pages.
 *
 * It works in two steps. First a subquery called "t" adds up daily rows with TOTALS_SQL.
 * Then METRICS_SQL calculates profit and ratios from these totals. The order matters:
 * the average of daily ROIs is not the ROI of the period.
 */

/** Inner step. "s" is campaign_statistics. */
export const TOTALS_SQL = `
  SUM(s.impressions) AS impressions,
  SUM(s.clicks)      AS clicks,
  SUM(s.conversions) AS conversions,
  SUM(s.spend)       AS spend,
  SUM(s.revenue)     AS revenue`;

/**
 * Exact values, used for sorting and conditions.
 * COALESCE: a campaign without statistics has spent 0.
 * NULLIF: division by zero gives NULL, "no value", instead of an error.
 * 100.0 comes first: in SQL 7 / 292 is 0, because both numbers are whole.
 */
export const METRIC = {
  impressions: 'COALESCE(t.impressions, 0)',
  clicks: 'COALESCE(t.clicks, 0)',
  conversions: 'COALESCE(t.conversions, 0)',
  spend: 'COALESCE(t.spend, 0)',
  revenue: 'COALESCE(t.revenue, 0)',
  profit: 'COALESCE(t.revenue - t.spend, 0)',
  roi: '100.0 * (t.revenue - t.spend) / NULLIF(t.spend, 0)',
  roas: 't.revenue / NULLIF(t.spend, 0)',
  conversionRate: '100.0 * t.conversions / NULLIF(t.clicks, 0)',
  ctr: '100.0 * t.clicks / NULLIF(t.impressions, 0)',
  cpa: 't.spend / NULLIF(t.conversions, 0)',
  cpc: 't.spend / NULLIF(t.clicks, 0)',
};

const COUNTERS = ['impressions', 'clicks', 'conversions'];
const RATIOS = ['roi', 'roas', 'conversionRate', 'ctr'];

/** Counters and ratios become numbers. Money stays NUMERIC, in JavaScript a text. */
function toColumn([name, expression]) {
  if (COUNTERS.includes(name)) return `(${expression})::bigint AS "${name}"`;
  if (RATIOS.includes(name)) return `ROUND(${expression}, 2)::float8 AS "${name}"`;
  return `ROUND(${expression}, 2) AS "${name}"`;
}

/** Outer step: the columns of the answer. Rounding happens only here, at the very end. */
export const METRICS_SQL = Object.entries(METRIC).map(toColumn).join(',\n  ');

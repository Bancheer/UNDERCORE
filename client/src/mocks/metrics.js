/*
 * All financial formulas in one place. In Phase 3 SQL does the same work on NUMERIC
 * columns. Here money is counted in whole cents, because integers add up exactly.
 */

const COUNTERS = ['impressions', 'clicks', 'conversions', 'spendCents', 'revenueCents'];

/** Adds up daily rows. Ratios must always be calculated from these totals. */
export function sumStatistics(rows) {
  const totals = Object.fromEntries(COUNTERS.map((counter) => [counter, 0]));

  for (const row of rows) {
    for (const counter of COUNTERS) {
      totals[counter] += row[counter];
    }
  }
  return totals;
}

/** Division that returns null instead of Infinity or NaN. */
function divide(numerator, denominator) {
  return denominator === 0 ? null : numerator / denominator;
}

function toPercent(numerator, denominator) {
  const ratio = divide(numerator, denominator);
  return ratio === null ? null : Math.round(ratio * 10_000) / 100;
}

/** 1245000 -> "12450.00", the same format in which PostgreSQL returns NUMERIC. */
function centsToMoney(cents) {
  return cents === null ? null : (Math.round(cents) / 100).toFixed(2);
}

export function calculateMetrics(totals) {
  const { impressions, clicks, conversions, spendCents, revenueCents } = totals;
  const profitCents = revenueCents - spendCents;

  return {
    impressions,
    clicks,
    conversions,
    spend: centsToMoney(spendCents),
    revenue: centsToMoney(revenueCents),
    profit: centsToMoney(profitCents),
    roi: toPercent(profitCents, spendCents),
    conversionRate: toPercent(conversions, clicks),
    ctr: toPercent(clicks, impressions),
    cpa: centsToMoney(divide(spendCents, conversions)),
    cpc: centsToMoney(divide(spendCents, clicks)),
  };
}

/**
 * Relative change in percent. The previous value is taken without its sign:
 * profit that moves from -100 to -50 has improved by 50%, not fallen.
 */
function getPercentChange(current, previous) {
  if (current === null || previous === null) {
    return null;
  }
  return toPercent(Number(current) - Number(previous), Math.abs(Number(previous)));
}

/** ROI and conversion rate are percentages already, so they change in points. */
function getPointChange(current, previous) {
  return current === null || previous === null
    ? null
    : Math.round((current - previous) * 100) / 100;
}

export function compareMetrics(current, previous) {
  const changes = {};

  for (const key of [
    'spend',
    'revenue',
    'profit',
    'clicks',
    'conversions',
    'cpa',
    'cpc',
  ]) {
    changes[key] = getPercentChange(current[key], previous[key]);
  }
  for (const key of ['roi', 'conversionRate']) {
    changes[key] = getPointChange(current[key], previous[key]);
  }
  return changes;
}

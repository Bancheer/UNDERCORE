const RELATIVE = ['spend', 'revenue', 'profit', 'clicks', 'conversions', 'cpa', 'cpc'];
const IN_POINTS = ['roi', 'conversionRate'];

function round(value) {
  return Math.round(value * 100) / 100;
}

/**
 * Change in percent. The previous value is taken without its sign: profit that moves
 * from -100 to -50 has improved by 50%. Nothing can be compared with zero.
 */
function getPercentChange(current, previous) {
  return previous === 0 ? null : round(((current - previous) / Math.abs(previous)) * 100);
}

/**
 * Compares two periods. Money arrives as text and becomes a Number here. That is fine
 * for a percentage with two decimals, but not for adding up money.
 */
export function compareMetrics(current, previous) {
  const compare = (name, getChange) =>
    current[name] === null || previous[name] === null
      ? null
      : getChange(Number(current[name]), Number(previous[name]));

  return Object.fromEntries([
    ...RELATIVE.map((name) => [name, compare(name, getPercentChange)]),
    // ROI 20% -> 25% is "+5 points". "+25%" would be confusing.
    ...IN_POINTS.map((name) => [
      name,
      compare(name, (now, before) => round(now - before)),
    ]),
  ]);
}

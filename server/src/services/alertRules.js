/*
 * The rules of notifications. Pure functions: no database and no clock, so every rule can
 * be checked by a simple test.
 */

/**
 * day: one campaign on one day, with profit, roi and budgetExcess already calculated in
 * SQL. settings: the rules of one person. isFinished: the day is over and its numbers are
 * complete.
 */
export function getAlerts(day, settings, isFinished) {
  const alerts = [];

  if (settings.budgetExceeded && Number(day.budgetExcess) > 0) {
    // Does not wait for the evening: money that is already spent does not come back
    alerts.push({
      type: 'budget_exceeded',
      title: 'Daily budget exceeded',
      value: day.budgetExcess,
    });
  }
  // Conversions arrive later than clicks, so in the morning every campaign looks bad
  if (!isFinished) {
    return alerts;
  }

  if (Number(day.profit) < 0) {
    if (settings.negativeProfit) {
      alerts.push({
        type: 'negative_profit',
        title: 'Negative profit',
        value: day.profit,
      });
    }
  } else if (settings.lowRoi && day.roi !== null && day.roi < settings.minRoi) {
    // A loss is reported above, a second message about the same day adds nothing
    alerts.push({
      type: 'low_roi',
      title: `ROI below ${settings.minRoi}%`,
      value: day.roi.toFixed(2),
    });
  }
  return alerts;
}

/** -180.5 -> "-$180.50" */
function formatMoney(value) {
  const amount = Number(value);
  return `${amount < 0 ? '-' : ''}$${Math.abs(amount).toFixed(2)}`;
}

/** The text for Telegram. Plain text: a campaign name cannot break any markup. */
export function getAlertMessage(alert, day) {
  return [
    'Campaign Alert',
    '',
    alert.title,
    `Campaign: ${day.campaignName}`,
    `Date: ${day.date}`,
    `Spend: ${formatMoney(day.spend)}`,
    `Revenue: ${formatMoney(day.revenue)}`,
    `Profit: ${formatMoney(day.profit)}`,
    `ROI: ${day.roi === null ? 'no data' : `${day.roi.toFixed(2)}%`}`,
  ].join('\n');
}

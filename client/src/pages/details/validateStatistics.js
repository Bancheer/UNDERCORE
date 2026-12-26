const WHOLE = /^\d{1,12}$/;
const MONEY = /^\d{1,10}(\.\d{1,2})?$/;

/** Returns { fieldName: message }. An empty object means that the form is correct. */
export function validateStatistics(form) {
  const errors = {};

  if (!form.date) errors.date = 'Select a date';
  for (const name of ['impressions', 'clicks', 'conversions']) {
    if (!WHOLE.test(form[name])) errors[name] = 'Enter a whole number';
  }
  for (const name of ['spend', 'revenue']) {
    if (!MONEY.test(form[name])) errors[name] = 'Enter an amount such as 150.50';
  }

  // A visitor sees the ad, then clicks, then buys. Every next number is smaller.
  if (!errors.clicks && Number(form.clicks) > Number(form.impressions)) {
    errors.clicks = 'Clicks cannot exceed impressions';
  }
  if (!errors.conversions && Number(form.conversions) > Number(form.clicks)) {
    errors.conversions = 'Conversions cannot exceed clicks';
  }
  return errors;
}

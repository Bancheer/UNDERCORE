const MAX_BUDGET = 1_000_000;

/** Returns { fieldName: message }. An empty object means that the form is correct. */
export function validateCampaign(form) {
  const errors = {};
  const name = form.name.trim();

  if (name.length < 3 || name.length > 100) {
    errors.name = 'Enter a name from 3 to 100 characters';
  }
  if (!form.trafficSourceId) errors.trafficSourceId = 'Select a traffic source';
  if (!form.assignedUserId) errors.assignedUserId = 'Select a media buyer';
  if (!form.countryCode) errors.countryCode = 'Select a country';
  if (!form.vertical) errors.vertical = 'Select a vertical';

  // Digits with at most two decimals: 150 or 150.50
  if (!/^\d+(\.\d{1,2})?$/.test(form.dailyBudget)) {
    errors.dailyBudget = 'Enter an amount such as 150 or 150.50';
  } else if (Number(form.dailyBudget) <= 0 || Number(form.dailyBudget) > MAX_BUDGET) {
    errors.dailyBudget = 'Enter an amount from $0.01 to $1,000,000';
  }
  return errors;
}

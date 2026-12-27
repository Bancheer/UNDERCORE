import { z } from 'zod';

const atLeastOneField = (fields) => Object.keys(fields).length > 0;

/** Intl knows the full list of time zones, so the project does not need its own. */
function isTimeZone(name) {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: name });
    return true;
  } catch {
    return false;
  }
}

export const alertSettingsBody = z
  .strictObject({
    negativeProfit: z.boolean(),
    budgetExceeded: z.boolean(),
    lowRoi: z.boolean(),
    syncResult: z.boolean(),
    minRoi: z.int().min(-999).max(999),
  })
  .partial()
  .refine(atLeastOneField, 'Send at least one field');

export const preferencesBody = z
  .strictObject({
    theme: z.enum(['dark', 'light']),
    timezone: z.string().max(64).refine(isTimeZone, 'Use a name such as Europe/Kyiv'),
    defaultDateRange: z.enum(['today', 'yesterday', 'last7', 'last30']),
  })
  .partial()
  .refine(atLeastOneField, 'Send at least one field');

import { z } from 'zod';

export const alertSettingsBody = z
  .strictObject({
    negativeProfit: z.boolean(),
    budgetExceeded: z.boolean(),
    lowRoi: z.boolean(),
    syncResult: z.boolean(),
    minRoi: z.int().min(-999).max(999),
  })
  .partial()
  .refine((fields) => Object.keys(fields).length > 0, 'Send at least one field');

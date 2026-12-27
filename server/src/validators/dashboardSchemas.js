import { z } from 'zod';
import { campaignFilters, numberFromText, queryWithRange } from './common.js';

const dashboardFilters = { ...campaignFilters, campaignId: numberFromText.optional() };

export const dashboardQuery = queryWithRange(dashboardFilters);

export const topCampaignsQuery = queryWithRange({
  ...campaignFilters,
  // desc: the most profitable first, asc: the biggest losses first
  order: z.enum(['asc', 'desc']).default('desc'),
  limit: numberFromText.pipe(z.number().max(20)).default(5),
});

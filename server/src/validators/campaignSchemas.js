import { z } from 'zod';
import { CAMPAIGN_SORT_KEYS } from '../repositories/campaignRepository.js';
import {
  campaignFilters,
  countryCode,
  id,
  money,
  pagination,
  queryWithRange,
  text,
  vertical,
} from './common.js';

const MAX_DAILY_BUDGET = 1_000_000;

const listFilters = {
  ...campaignFilters,
  status: z.enum(['draft', 'active', 'paused', 'archived']).optional(),
  performance: z.enum(['high', 'low']).optional(),
  search: text(0, 100).optional(),
  sort: z.enum(CAMPAIGN_SORT_KEYS).default('spend'),
  order: z.enum(['asc', 'desc']).default('desc'),
};

export const campaignListQuery = queryWithRange({ ...listFilters, ...pagination });
export const campaignExportQuery = queryWithRange(listFilters);

const campaignFields = z.strictObject({
  name: text(3, 100),
  // "archived" is missing on purpose: archiving is a separate action
  status: z.enum(['draft', 'active', 'paused']),
  trafficSourceId: id,
  assignedUserId: id,
  countryCode,
  vertical,
  dailyBudget: money.refine(
    (amount) => Number(amount) > 0 && Number(amount) <= MAX_DAILY_BUDGET,
    'Enter an amount from 0.01 to 1000000',
  ),
});

export const createCampaignBody = campaignFields.extend({
  status: campaignFields.shape.status.default('draft'),
  // Required only for an administrator, see getAssignee() in campaignService.js
  assignedUserId: id.optional(),
});

/** PATCH changes only the fields that are sent, but an empty request is a mistake. */
export const updateCampaignBody = campaignFields
  .partial()
  .refine((fields) => Object.keys(fields).length > 0, 'Send at least one field');

/** Several campaigns at once: to archive them or to assign them to a user. */
export const campaignIdsBody = z.strictObject({ ids: z.array(id).min(1).max(100) });

export const createNoteBody = z.strictObject({ body: text(1, 1000) });

import { z } from 'zod';
import { pagination } from './common.js';

export const notificationListQuery = z.strictObject({
  ...pagination,
  state: z.enum(['unread']).optional(),
  type: z
    .enum([
      'negative_profit',
      'budget_exceeded',
      'low_roi',
      'sync_failed',
      'sync_completed',
      'campaign_assigned',
    ])
    .optional(),
});

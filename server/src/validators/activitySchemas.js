import { z } from 'zod';
import { numberFromText, pagination, text } from './common.js';

export const activityListQuery = z.strictObject({
  ...pagination,
  search: text(0, 100).optional(),
  userId: numberFromText.optional(),
  entityType: z
    .enum(['campaign', 'source', 'user', 'integration', 'settings'])
    .optional(),
  entityId: numberFromText.optional(),
});

import { z } from 'zod';
import { filterDay, numberFromText, pagination, text } from './common.js';

export const activityListQuery = z
  .strictObject({
    ...pagination,
    search: text(0, 100).optional(),
    userId: numberFromText.optional(),
    entityType: z
      .enum(['campaign', 'source', 'user', 'integration', 'settings'])
      .optional(),
    entityId: numberFromText.optional(),
    // Unlike in reports, one date is enough: "everything since Monday"
    from: filterDay.optional(),
    to: filterDay.optional(),
  })
  .refine(({ from, to }) => !from || !to || from <= to, {
    path: ['from'],
    message: 'The start date is after the end date',
  });

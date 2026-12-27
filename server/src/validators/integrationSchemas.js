import { z } from 'zod';
import { id, pagination, text } from './common.js';

export const syncLogsQuery = z.strictObject(pagination);

export const updateIntegrationBody = z
  .strictObject({
    isEnabled: z.boolean(),
    syncIntervalMinutes: z.int().min(5).max(1440),
    // The id of a group is negative. An empty text removes the chat.
    chatId: z.string().regex(/^(-?\d{1,20})?$/, 'Enter a numeric chat ID'),
  })
  .partial()
  .refine((fields) => Object.keys(fields).length > 0, 'Send at least one field');

const externalId = text(1, 100);
export const linkBody = z.strictObject({ externalId, campaignId: id });
/** In the address, because DELETE usually has no body. */
export const linkQuery = z.strictObject({ externalId });

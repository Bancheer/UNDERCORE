import { withTransaction } from '../config/database.js';
import { insertActivity } from '../repositories/activityLogRepository.js';
import * as integrationRepository from '../repositories/integrationRepository.js';
import { notFoundError, validationError } from '../utils/AppError.js';

export const PROVIDER_NAMES = {
  mock: 'Mock statistics API',
  binom: 'Binom Tracker',
  telegram: 'Telegram',
};

export async function listSyncLogs(id, { page, limit }) {
  if (!(await integrationRepository.findIntegration(id))) {
    throw notFoundError('Integration');
  }
  const { rows, total } = await integrationRepository.listSyncLogs(id, {
    limit,
    offset: (page - 1) * limit,
  });
  return { rows, meta: { page, limit, total } };
}

/** Telegram has a chat but nothing to synchronize. The others are the opposite. */
function assertSettingsFit(provider, { syncIntervalMinutes, chatId }) {
  if (provider === 'telegram' && syncIntervalMinutes !== undefined) {
    throw validationError([
      { field: 'syncIntervalMinutes', message: 'Telegram does not synchronize data' },
    ]);
  }
  if (provider !== 'telegram' && chatId !== undefined) {
    throw validationError([{ field: 'chatId', message: 'Only Telegram has a chat' }]);
  }
}

/** Public settings only. Keys and tokens live in the environment of the server. */
export async function updateIntegration(admin, id, { chatId, ...changes }) {
  return withTransaction(async (client) => {
    const before = await integrationRepository.lockIntegration(client, id);
    if (!before) {
      throw notFoundError('Integration');
    }
    assertSettingsFit(before.provider, { ...changes, chatId });

    const after = await integrationRepository.updateIntegration(client, id, {
      ...before,
      ...changes,
      config: chatId === undefined ? before.config : { ...before.config, chatId },
    });
    const fields = Object.keys(changes).filter((field) => before[field] !== after[field]);
    if (before.config.chatId !== after.config.chatId) {
      fields.push('chatId');
    }

    if (fields.length > 0) {
      await insertActivity(client, {
        userId: admin.id,
        action: 'updated',
        entityType: 'integration',
        items: [{ id, name: PROVIDER_NAMES[before.provider] }],
        details: { fields },
      });
    }
    return after;
  });
}

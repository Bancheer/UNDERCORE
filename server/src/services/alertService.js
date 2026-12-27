import { withTransaction } from '../config/database.js';
import * as alertRepository from '../repositories/alertRepository.js';
import { findPreviousScheduledStatus } from '../repositories/syncRepository.js';
import { addDays, getToday } from '../utils/dates.js';
import { getAlertMessage, getAlerts } from './alertRules.js';
import { queueMessages } from './telegramService.js';

/**
 * Compares yesterday and today with the rules of every person. Safe to run at any time:
 * the same campaign, day and rule give a notification only once.
 * Returns the number of new notifications.
 */
export async function checkCampaigns(today = getToday()) {
  const days = await alertRepository.listCampaignDays({
    yesterday: addDays(today, -1),
    today,
  });

  const found = days.flatMap((day) =>
    getAlerts(day, day, day.isFinished).map((alert) => ({
      ...alert,
      day,
      userId: day.userId,
      campaignId: day.campaignId,
      message: day.campaignName,
      dedupeKey: `${alert.type}:${day.campaignId}:${day.date}`,
    })),
  );
  if (found.length === 0) {
    return 0;
  }

  return withTransaction(async (client) => {
    const added = await alertRepository.insertNotifications(
      client,
      found.map(({ day, ...notification }) => notification),
    );
    // The chat is shared, so it follows the rules of administrators
    const newKeys = new Set(added.map((item) => `${item.userId} ${item.dedupeKey}`));
    const messages = found
      .filter(
        ({ day, userId, dedupeKey }) =>
          day.userRole === 'admin' && newKeys.has(`${userId} ${dedupeKey}`),
      )
      .map(({ day, ...alert }) => ({
        dedupeKey: alert.dedupeKey,
        topic: `${alert.type}:${alert.campaignId}`,
        body: getAlertMessage(alert, day),
      }));
    await queueMessages(client, messages);
    return added.length;
  });
}

/**
 * Tells administrators that scheduled synchronizations broke or work again. Only a change
 * is news: a run every ten minutes would otherwise give 144 messages a day.
 */
export async function reportScheduledRun({ integrationId, runId, name, error }) {
  const previous = await findPreviousScheduledStatus(integrationId, runId);
  const status = error ? 'failed' : 'success';
  if (status === (previous ?? 'success')) {
    return;
  }

  const type = error ? 'sync_failed' : 'sync_completed';
  const title = error ? 'Synchronization failed' : 'Synchronization works again';
  const message = error ? `${name}: ${error.message}` : name;
  const dedupeKey = `sync:${runId}`;
  const userIds = await alertRepository.listSyncRecipients();

  await withTransaction(async (client) => {
    const added = await alertRepository.insertNotifications(
      client,
      userIds.map((userId) => ({ userId, type, title, message, dedupeKey })),
    );
    if (added.length > 0) {
      await queueMessages(client, [
        { dedupeKey, topic: `${type}:${integrationId}`, body: `${title}\n\n${message}` },
      ]);
    }
  });
}

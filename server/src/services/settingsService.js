import { withTransaction } from '../config/database.js';
import { insertActivity } from '../repositories/activityLogRepository.js';
import * as settingsRepository from '../repositories/settingsRepository.js';

export async function getSettings({ id }) {
  return { alerts: await settingsRepository.getAlertSettings(id) };
}

/** Everyone changes only their own rules: the id comes from the session. */
export async function updateAlerts({ id }, changes) {
  return withTransaction(async (client) => {
    const alerts = await settingsRepository.updateAlertSettings(client, id, changes);
    await insertActivity(client, {
      userId: id,
      action: 'updated',
      entityType: 'settings',
      items: [{ id, name: 'Notification rules' }],
      details: { fields: Object.keys(changes) },
    });
    return alerts;
  });
}

export function getPreferences({ id }) {
  return settingsRepository.getPreferences(id);
}

/** The log is about the work of the team, and the color of a page is not part of it. */
export function updatePreferences({ id }, changes) {
  return settingsRepository.updatePreferences(id, changes);
}

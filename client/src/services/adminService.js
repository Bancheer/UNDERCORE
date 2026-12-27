import { apiDelete, apiGet, apiGetPage, apiPatch, apiPost } from './apiClient.js';

/* Management pages, the activity log, notifications and settings. */

const SYNC_LOGS_LIMIT = 20;

// ---------- Traffic sources ----------

export function listSources(range) {
  return apiGet('/traffic-sources', { query: range });
}

/** Without an id creates a source, with an id renames it. */
export function saveSource(id, { name }) {
  return id
    ? apiPatch(`/traffic-sources/${id}`, { name })
    : apiPost('/traffic-sources', { name });
}

export function setSourceArchived(id, isArchived) {
  return isArchived
    ? apiDelete(`/traffic-sources/${id}`)
    : apiPost(`/traffic-sources/${id}/restore`);
}

// ---------- Team ----------

export function listUsers(range) {
  return apiGet('/users', { query: range });
}

/** Without an id creates an account. An empty password of an existing one is not changed. */
export function saveUser(id, { fullName, email, role, password }) {
  const fields = { fullName, email, role, ...(password && { password }) };
  return id ? apiPatch(`/users/${id}`, fields) : apiPost('/users', fields);
}

export function setUserActive(id, isActive) {
  return apiPatch(`/users/${id}`, { isActive });
}

export function assignCampaigns(userId, ids) {
  return apiPost(`/users/${userId}/campaigns`, { ids });
}

export async function getUserOptions() {
  const users = await apiGet('/users');
  return users.map((user) => ({ value: String(user.id), label: user.fullName }));
}

// ---------- Integrations ----------

/** Every integration with its last runs, newest first. */
export async function listIntegrations() {
  const integrations = await apiGet('/integrations');

  return Promise.all(
    integrations.map(async (integration) => ({
      ...integration,
      logs: await apiGet(`/integrations/${integration.id}/logs`, {
        query: { limit: SYNC_LOGS_LIMIT },
      }),
    })),
  );
}

export function saveIntegration(id, changes) {
  return apiPatch(`/integrations/${id}`, changes);
}

// ---------- Notifications ----------

export function listNotifications(query) {
  return apiGetPage('/notifications', query);
}

export function markNotificationRead(id) {
  return apiPatch(`/notifications/${id}/read`);
}

export function markAllNotificationsRead() {
  return apiPatch('/notifications/read-all');
}

// ---------- Activity log ----------

export function listActivity(query) {
  return apiGetPage('/activity-logs', query);
}

// ---------- Settings ----------

export function getSettings() {
  return apiGet('/settings');
}

export function saveAlerts({ minRoi, ...alerts }) {
  return apiPatch('/settings/alerts', { ...alerts, minRoi: Number(minRoi) });
}

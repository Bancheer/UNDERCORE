import { apiDelete, apiGet, apiGetPage, apiPatch, apiPost } from './apiClient.js';

/* Management pages, the activity log, notifications and settings. */

const SYNC_LOGS_LIMIT = 20;
/** The server gives an external system up to two minutes. */
const PROVIDER_TIMEOUT_MS = 130_000;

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

export function getUser({ id }) {
  return apiGet(`/users/${id}`);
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

export function testIntegration(id) {
  return apiPost(`/integrations/${id}/test`, undefined, {
    timeoutMs: PROVIDER_TIMEOUT_MS,
  });
}

export function syncIntegration(id) {
  return apiPost(`/integrations/${id}/sync`, undefined, {
    timeoutMs: PROVIDER_TIMEOUT_MS,
  });
}

/** Campaigns of the external system, each with our campaign linked to it, or null. */
export function listProviderCampaigns({ id }) {
  return apiGet(`/integrations/${id}/campaigns`, { timeoutMs: PROVIDER_TIMEOUT_MS });
}

export function linkCampaign(id, externalId, campaignId) {
  return apiPost(
    `/integrations/${id}/links`,
    { externalId, campaignId },
    { timeoutMs: PROVIDER_TIMEOUT_MS },
  );
}

export function unlinkCampaign(id, externalId) {
  return apiDelete(`/integrations/${id}/links`, { externalId });
}

export function getSyncStatus() {
  return apiGet('/sync-status');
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

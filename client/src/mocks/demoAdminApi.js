import { ApiError } from '../services/apiClient.js';
import { addDays, getToday } from '../utils/dates.js';
import { DEMO_ACCOUNT } from './demoApi.js';
import {
  findById,
  getNextId,
  getRowsFor,
  logActivity,
  paginate,
  simulateState,
  sortRows,
  store,
} from './demoStore.js';
import { calculateMetrics, sumStatistics } from './metrics.js';

/* TEMPORARY backend: management pages and settings. See demoStore.js. */

/** Statistics of all campaigns that belong to a source or to a user. */
function summarizeCampaigns(campaigns, range) {
  return {
    campaigns: campaigns.length,
    activeCampaigns: campaigns.filter((item) => item.status === 'active').length,
    ...calculateMetrics(sumStatistics(getRowsFor(campaigns, range))),
  };
}

function isSameText(a, b) {
  return a.trim().toLowerCase() === b.trim().toLowerCase();
}

// ---------- Traffic sources ----------

/** GET /traffic-sources */
export async function listSources({ from, to, sort, order }) {
  const state = await simulateState();
  const rows = (state === 'empty' ? [] : store.sources).map((source) => ({
    id: source.id,
    name: source.name,
    status: source.archivedAt ? 'archived' : 'active',
    ...summarizeCampaigns(
      store.campaigns.filter((item) => item.trafficSourceId === source.id),
      { from, to },
    ),
  }));
  return sortRows(rows, sort, order);
}

/** POST /traffic-sources, or PATCH /traffic-sources/:id when there is an id */
export async function saveSource(id, { name }) {
  if (store.sources.some((item) => item.id !== id && isSameText(item.name, name))) {
    throw new ApiError('CONFLICT', 'A source with this name already exists');
  }

  if (id) {
    const source = findById(store.sources, id);
    source.name = name.trim();
    logActivity('updated', 'source', source);
  } else {
    const source = { id: getNextId(store.sources), name: name.trim(), archivedAt: null };
    store.sources.push(source);
    logActivity('created', 'source', source);
  }
}

/** DELETE /traffic-sources/:id archives, POST /traffic-sources/:id/restore restores */
export async function setSourceArchived(id, isArchived) {
  const source = findById(store.sources, id);
  source.archivedAt = isArchived ? new Date().toISOString() : null;
  logActivity(isArchived ? 'archived' : 'restored', 'source', source);
}

// ---------- Team ----------

/** GET /users */
export async function listUsers({ from, to, sort, order }) {
  const state = await simulateState();
  const rows = (state === 'empty' ? [] : store.users).map((user) => ({
    id: user.id,
    name: user.fullName,
    email: user.email,
    role: user.role,
    status: user.isActive ? 'active' : 'inactive',
    lastLoginAt: user.lastLoginAt,
    ...summarizeCampaigns(
      store.campaigns.filter((item) => item.assignedUserId === user.id),
      { from, to },
    ),
  }));
  return sortRows(rows, sort, order);
}

function logUser(action, user, details) {
  logActivity(action, 'user', { id: user.id, name: user.fullName }, details);
}

/** POST /users, or PATCH /users/:id when there is an id */
export async function saveUser(id, input) {
  const fields = {
    fullName: input.fullName.trim(),
    email: input.email.trim().toLowerCase(),
    role: input.role,
  };

  if (store.users.some((item) => item.id !== id && item.email === fields.email)) {
    throw new ApiError('CONFLICT', 'A user with this email already exists');
  }
  // Otherwise the last administrator could lock everyone out.
  if (id === store.users[0].id && fields.role !== 'admin') {
    throw new ApiError('CONFLICT', 'You cannot remove your own administrator role');
  }
  if (id && fields.role === 'admin' && findById(store.users, id).role !== 'admin') {
    const hasCampaigns = store.campaigns.some((item) => item.assignedUserId === id);
    if (hasCampaigns) {
      throw new ApiError('CONFLICT', 'Move the campaigns to another buyer first');
    }
  }

  if (id) {
    const user = findById(store.users, id);
    Object.assign(user, fields);
    logUser('updated', user);
  } else {
    const user = {
      id: getNextId(store.users),
      ...fields,
      isActive: true,
      lastLoginAt: null,
    };
    store.users.push(user);
    logUser('created', user);
  }
}

/** PATCH /users/:id with the is_active field only */
export async function setUserActive(id, isActive) {
  if (id === store.users[0].id) {
    throw new ApiError('CONFLICT', 'You cannot deactivate your own account');
  }
  const user = findById(store.users, id);
  user.isActive = isActive;
  logUser(isActive ? 'activated' : 'deactivated', user);
}

/** GET /campaigns, reduced to what the assignment window needs */
export async function listAssignments() {
  return store.campaigns
    .filter((campaign) => campaign.status !== 'archived')
    .map((campaign) => ({
      id: campaign.id,
      name: campaign.name,
      userId: campaign.assignedUserId,
      userName: findById(store.users, campaign.assignedUserId).fullName,
    }));
}

/** POST /users/:id/campaigns: these campaigns now belong to the user */
export async function assignCampaigns(userId, campaignIds) {
  const user = findById(store.users, userId);

  for (const id of campaignIds) {
    findById(store.campaigns, id).assignedUserId = userId;
  }
  logUser('assigned campaigns to', user, `Campaigns: ${campaignIds.length}`);
}

// ---------- Integrations ----------

/** GET /integrations, each one with its history. Secrets are never in the answer. */
export async function listIntegrations() {
  await simulateState();

  return store.integrations.map((integration) => ({
    ...structuredClone(integration),
    logs: store.syncLogs.filter((log) => log.integrationId === integration.id),
  }));
}

function requireConnection(integration) {
  if (integration.state !== 'connected') {
    throw new ApiError(
      'NOT_CONFIGURED',
      `${integration.name} has no credentials on the server`,
    );
  }
}

/** POST /integrations/:id/test. The demo version sends nothing over the network. */
export async function testIntegration(id) {
  requireConnection(findById(store.integrations, id));
}

/** POST /integrations/:id/sync. The demo version only writes to the history. */
export async function syncIntegration(id) {
  const integration = findById(store.integrations, id);
  requireConnection(integration);

  store.syncLogs.unshift({
    id: getNextId(store.syncLogs),
    integrationId: id,
    trigger: 'manual',
    status: 'success',
    records: store.campaigns.filter((item) => item.status === 'active').length,
    message: '',
    startedAt: new Date().toISOString(),
  });
  logActivity('synchronized', 'integration', integration);
}

/** PATCH /integrations/:id */
export async function saveIntegrationConfig(id, config) {
  const integration = findById(store.integrations, id);
  integration.config = { ...config };
  logActivity('updated', 'integration', integration);
}

// ---------- Notifications ----------

function createCampaignNotifications(date) {
  const { negativeProfit, budgetExceeded, lowRoi, minRoi } = store.settings;
  const notifications = [];

  for (const campaign of store.campaigns.filter((item) => item.status === 'active')) {
    const rows = getRowsFor([campaign], { from: date, to: date });
    const { spend, profit, roi } = calculateMetrics(sumStatistics(rows));
    const add = (type, title, value) =>
      notifications.push({
        id: `${type}:${campaign.id}:${date}`,
        type,
        title,
        value,
        campaignId: campaign.id,
        text: campaign.name,
        createdAt: `${addDays(date, 1)}T00:05:00.000Z`,
      });

    if (Number(profit) < 0) {
      if (negativeProfit) add('negativeProfit', 'Negative profit', profit);
    } else if (lowRoi && roi !== null && roi < Number(minRoi)) {
      // A loss is reported above, a second message about the same day adds nothing.
      add('lowRoi', `ROI below ${minRoi}%`, roi);
    }
    if (budgetExceeded && Math.round(Number(spend) * 100) > campaign.dailyBudgetCents) {
      const excess = Number(spend) - campaign.dailyBudgetCents / 100;
      add('budgetExceeded', 'Daily budget exceeded', excess.toFixed(2));
    }
  }
  return notifications;
}

function createSyncNotifications() {
  if (!store.settings.syncResult) {
    return [];
  }
  return store.syncLogs.map((log) => ({
    id: `sync:${log.id}`,
    type: log.status === 'failed' ? 'syncFailed' : 'syncCompleted',
    title:
      log.status === 'failed' ? 'Synchronization failed' : 'Synchronization completed',
    value: null,
    campaignId: null,
    text: findById(store.integrations, log.integrationId).name,
    createdAt: log.startedAt,
  }));
}

/** GET /notifications. Built from yesterday's statistics, newest first. */
export async function listNotifications({ state: filter, type, page, limit } = {}) {
  const demoState = await simulateState();
  const all = [
    ...createCampaignNotifications(addDays(getToday(), -1)),
    ...createSyncNotifications(),
  ]
    .map((item) => ({ ...item, isRead: store.readNotificationIds.has(item.id) }))
    .toSorted((a, b) => b.createdAt.localeCompare(a.createdAt));

  const matching = (demoState === 'empty' ? [] : all).filter(
    (item) => (filter !== 'unread' || !item.isRead) && (!type || item.type === type),
  );
  const { data, meta } = paginate(matching, page, limit);

  return {
    data,
    meta: { ...meta, unread: all.filter((item) => !item.isRead).length },
  };
}

/** PATCH /notifications/:id/read */
export async function markNotificationRead(id) {
  store.readNotificationIds.add(id);
}

/** PATCH /notifications/read-all */
export async function markAllNotificationsRead() {
  const { data } = await listNotifications({ limit: 1000 });
  data.forEach((item) => store.readNotificationIds.add(item.id));
}

// ---------- Activity logs ----------

/** GET /activity-logs */
export async function listActivity(query) {
  const state = await simulateState();
  const { search = '', userId, entityType, entityId, page, limit } = query;
  const text = search.trim().toLowerCase();

  const rows = (state === 'empty' ? [] : store.activity).filter(
    (item) =>
      (!userId || item.userId === Number(userId)) &&
      (!entityType || item.entityType === entityType) &&
      (!entityId || item.entityId === entityId) &&
      item.entityName.toLowerCase().includes(text),
  );
  const { data, meta } = paginate(rows, page, limit);

  return {
    data: data.map((item) => ({
      ...item,
      userName: findById(store.users, item.userId).fullName,
    })),
    meta,
  };
}

/** GET /users, reduced to names for the filter of the journal */
export async function getUserOptions() {
  return store.users.map((user) => ({ value: String(user.id), label: user.fullName }));
}

// ---------- Settings ----------

/** GET /settings */
export async function getSettings() {
  await simulateState();
  const { fullName, email } = store.users[0];
  return { profile: { fullName, email }, alerts: { ...store.settings } };
}

/** PATCH /auth/me */
export async function saveProfile({ fullName }) {
  store.users[0].fullName = fullName.trim();
  logUser('updated', store.users[0]);
}

/** PATCH /settings/alerts */
export async function saveAlerts(alerts) {
  store.settings = { ...alerts };
  logActivity('updated', 'settings', { id: 1, name: 'Notification rules' });
}

/** PATCH /auth/password */
export async function changePassword({ currentPassword, newPassword }) {
  if (currentPassword !== DEMO_ACCOUNT.password) {
    throw new ApiError('INVALID_CREDENTIALS', 'The current password is incorrect');
  }
  DEMO_ACCOUNT.password = newPassword;
}

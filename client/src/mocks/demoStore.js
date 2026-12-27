import { ApiError } from '../services/apiClient.js';
import { formatCampaignId } from '../utils/format.js';
import { createDemoData } from './demoData.js';

/*
 * TEMPORARY. The files in mocks/ play the role of the backend until Phase 5. This one
 * is the "database": it keeps the data in memory, so reloading the page restores the
 * original state. The other files are named after groups of future endpoints.
 */
export const store = { ...createDemoData(), currentUserId: 1 };

/** For tests: starts again from clean data. */
export function resetDemoData(now) {
  Object.assign(store, createDemoData(now), { currentUserId: 1 });
}

export function isDemoAdmin() {
  return store.users.find((user) => user.id === store.currentUserId).role === 'admin';
}

export function isVisibleToDemoUser(ownerId) {
  return isDemoAdmin() || ownerId === store.currentUserId;
}

/**
 * Shows the demo data the way the real API would show it to this person. A media buyer
 * sees only their own campaigns. This imitates the rule and protects nothing: the whole
 * demo data is a part of the page.
 */
export function setDemoUser(user) {
  const isAnotherUser = store.currentUserId !== user.id;
  if (isAnotherUser) {
    resetDemoData();
    store.currentUserId = user.id;
  }

  const known = store.users.find((item) => item.id === user.id);
  if (known) {
    Object.assign(known, user);
  } else {
    store.users.push({ ...user, isActive: true, lastLoginAt: new Date().toISOString() });
  }
  if (isAnotherUser) {
    store.campaigns = store.campaigns.filter((campaign) =>
      isVisibleToDemoUser(campaign.assignedUserId),
    );
  }
}

/**
 * Add ?demo=loading, ?demo=error or ?demo=empty to the address to look at these
 * states without breaking anything.
 */
export async function simulateState() {
  const state = new URLSearchParams(window.location.search).get('demo');

  if (state === 'loading') {
    await new Promise(() => {});
  }
  if (state === 'error') {
    throw new ApiError('API_UNREACHABLE', 'The API did not return a valid response');
  }
  return state;
}

export function findById(list, id) {
  const item = list.find((candidate) => candidate.id === id);

  if (!item) {
    throw new ApiError('NOT_FOUND', 'The record was not found');
  }
  return item;
}

export function pickIdAndName(list, id, nameField) {
  return { id, name: findById(list, id)[nameField] };
}

export function getNextId(list) {
  return Math.max(0, ...list.map((item) => item.id)) + 1;
}

/** Writes who did what. entity: an object with id and name. */
export function logActivity(action, entityType, entity, details = '') {
  store.activity.unshift({
    id: getNextId(store.activity),
    userId: store.currentUserId,
    action,
    entityType,
    entityId: entity.id,
    entityName: entity.name,
    details,
    createdAt: new Date().toISOString(),
  });
}

/** Returns a function that gives the rows of one campaign for the period. */
export function groupByCampaign({ from, to }) {
  const groups = Map.groupBy(
    store.statistics.filter((row) => row.date >= from && row.date <= to),
    (row) => row.campaignId,
  );
  return (campaignId) => groups.get(campaignId) ?? [];
}

export function getRowsFor(campaigns, range) {
  const getRows = groupByCampaign(range);
  return campaigns.flatMap((campaign) => getRows(campaign.id));
}

export function matchesFilters(campaign, filters) {
  const { campaignId, sourceId, userId, country, vertical, search } = filters;
  const text = `${campaign.name} ${formatCampaignId(campaign.id)}`.toLowerCase();

  return (
    (!campaignId || campaign.id === campaignId) &&
    (!sourceId || campaign.trafficSourceId === Number(sourceId)) &&
    (!userId || campaign.assignedUserId === Number(userId)) &&
    (!country || campaign.countryCode === country) &&
    (!vertical || campaign.vertical === vertical) &&
    (!search || text.includes(search.trim().toLowerCase()))
  );
}

/** These columns hold decimal strings. As text "9.00" would be bigger than "10.00". */
const MONEY_KEYS = ['spend', 'revenue', 'profit', 'cpa', 'cpc', 'dailyBudget'];

function getSortValue(row, key) {
  const value = row[key] ?? null;

  if (value !== null && MONEY_KEYS.includes(key)) {
    return Number(value);
  }
  // Linked records are objects such as { id, name }.
  return value?.name ?? value;
}

export function sortRows(rows, key, order) {
  const direction = order === 'asc' ? 1 : -1;

  // toSorted keeps the original order of equal rows.
  return rows.toSorted((a, b) => {
    const left = getSortValue(a, key);
    const right = getSortValue(b, key);

    // Rows without a value stay at the end in both directions.
    if (left === null || right === null) {
      return (left === null) - (right === null);
    }
    const difference =
      typeof left === 'string' ? left.localeCompare(right) : Math.sign(left - right);
    return difference * direction;
  });
}

/** Cuts one page out of a list and describes it in "meta", like the real API will. */
export function paginate(rows, page = 1, limit = 20) {
  const lastPage = Math.max(1, Math.ceil(rows.length / limit));
  const currentPage = Math.min(page, lastPage);

  return {
    data: rows.slice((currentPage - 1) * limit, currentPage * limit),
    meta: { page: currentPage, limit, total: rows.length },
  };
}

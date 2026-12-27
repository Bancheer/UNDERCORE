import { ApiError } from '../services/apiClient.js';
import { addDays, getToday, HISTORY_DAYS } from '../utils/dates.js';
import { toCampaignResponse } from './demoApi.js';
import {
  findById,
  getNextId,
  getRowsFor,
  logActivity,
  simulateState,
  store,
} from './demoStore.js';
import { calculateMetrics, sumStatistics } from './metrics.js';

/* TEMPORARY backend: one campaign with its statistics and notes. See demoStore.js. */

/** GET /campaigns/:id */
export async function getCampaign({ id, from, to }) {
  await simulateState();
  const campaign = findById(store.campaigns, id);
  return toCampaignResponse(campaign, getRowsFor([campaign], { from, to }));
}

/** GET /campaigns/:id/statistics, newest day first */
export async function getCampaignStatistics({ id, from, to }) {
  await simulateState();

  return getRowsFor([findById(store.campaigns, id)], { from, to })
    .map((row) => ({
      id: row.id,
      date: row.date,
      dataSource: row.dataSource,
      ...calculateMetrics(sumStatistics([row])),
    }))
    .toSorted((a, b) => b.date.localeCompare(a.date));
}

function toStoredStatistics(input) {
  return {
    impressions: Number(input.impressions),
    clicks: Number(input.clicks),
    conversions: Number(input.conversions),
    spendCents: Math.round(Number(input.spend) * 100),
    revenueCents: Math.round(Number(input.revenue) * 100),
    dataSource: 'manual',
  };
}

/**
 * POST /campaigns/:id/statistics
 * A campaign has one row per day, so manual numbers replace the imported ones.
 */
export async function addStatistics(campaignId, input) {
  const campaign = findById(store.campaigns, campaignId);
  const existing = store.statistics.find(
    (row) => row.campaignId === campaignId && row.date === input.date,
  );

  if (existing?.dataSource === 'manual') {
    throw new ApiError('CONFLICT', 'This day already has manual data. Edit it instead');
  }
  if (input.date > getToday() || input.date < addDays(getToday(), 1 - HISTORY_DAYS)) {
    throw new ApiError('VALIDATION_ERROR', 'The date must be within the last 90 days');
  }

  if (existing) {
    Object.assign(existing, toStoredStatistics(input));
  } else {
    store.statistics.push({
      id: `${campaignId}:${input.date}`,
      campaignId,
      date: input.date,
      ...toStoredStatistics(input),
    });
  }
  logActivity('added statistics', 'campaign', campaign, `Date: ${input.date}`);
}

/** PATCH /statistics/:id, only for rows entered by hand */
export async function updateStatistics(id, input) {
  const row = findById(store.statistics, id);

  if (row.dataSource !== 'manual') {
    throw new ApiError('CONFLICT', 'Imported data cannot be edited');
  }
  Object.assign(row, toStoredStatistics(input));
  logActivity(
    'edited statistics',
    'campaign',
    findById(store.campaigns, row.campaignId),
    `Date: ${row.date}`,
  );
}

/** GET /campaigns/:id/notes */
export async function listNotes({ campaignId }) {
  await simulateState();

  return store.notes
    .filter((note) => note.campaignId === campaignId)
    .map((note) => ({
      ...note,
      authorName: findById(store.users, note.authorId).fullName,
    }))
    .toSorted((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/** POST /campaigns/:id/notes */
export async function addNote(campaignId, body) {
  store.notes.push({
    id: getNextId(store.notes),
    campaignId,
    authorId: store.currentUserId,
    body: body.trim(),
    createdAt: new Date().toISOString(),
  });
  logActivity('added a note', 'campaign', findById(store.campaigns, campaignId));
}

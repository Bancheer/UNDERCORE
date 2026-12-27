import { randomUUID } from 'node:crypto';
import { withTransaction } from '../config/database.js';
import { insertCampaignActivity } from '../repositories/activityLogRepository.js';
import { insertNotifications } from '../repositories/alertRepository.js';
import * as campaignRepository from '../repositories/campaignRepository.js';
import * as noteRepository from '../repositories/noteRepository.js';
import {
  findTrafficSourceById,
  listSourceNames,
} from '../repositories/trafficSourceRepository.js';
import { findUserById, listBuyerNames } from '../repositories/userRepository.js';
import {
  conflictError,
  forbiddenError,
  notFoundError,
  validationError,
} from '../utils/AppError.js';
import { buildCsv } from '../utils/csv.js';
import { getDefaultRange } from '../utils/dates.js';
import { canAccess, getOwnerId, isAdmin } from './access.js';

const MAX_NAME_LENGTH = 100;
const COPY_SUFFIX = ' (copy)';
const MAX_EXPORT_ROWS = 10_000;

/** 433 -> "CMP-00433", as in the interface */
const formatCampaignId = (id) => `CMP-${String(id).padStart(5, '0')}`;

const toColumn = ([label, getValue]) => ({ label, getValue });
const EXPORT_COLUMNS = [
  ['ID', (row) => formatCampaignId(row.id)],
  ['Campaign', (row) => row.name],
  ['Status', (row) => row.status],
  ['Source', (row) => row.trafficSource.name],
  ['Media buyer', (row) => row.assignedUser.name],
  ['Country', (row) => row.countryCode],
  ['Vertical', (row) => row.vertical],
  ['Daily budget', (row) => row.dailyBudget],
  ['Spend', (row) => row.spend],
  ['Revenue', (row) => row.revenue],
  ['Profit', (row) => row.profit],
  ['ROI, %', (row) => row.roi],
  ['Impressions', (row) => row.impressions],
  ['Clicks', (row) => row.clicks],
  ['Conversions', (row) => row.conversions],
  ['CR, %', (row) => row.conversionRate],
  ['CPA', (row) => row.cpa],
  ['CPC', (row) => row.cpc],
  ['Created', (row) => row.createdAt.toISOString().slice(0, 10)],
].map(toColumn);

export async function listCampaigns(user, { page, limit, ...filters }) {
  const query = { ...filters, ownerId: getOwnerId(user) };
  const statusCounts = await campaignRepository.countCampaignsByStatus(query);
  const all = Object.values(statusCounts).reduce((sum, count) => sum + count, 0);
  const total = query.status ? (statusCounts[query.status] ?? 0) : all;

  const rows = await campaignRepository.listCampaigns({
    ...query,
    limit,
    offset: (page - 1) * limit,
  });
  return { rows, meta: { page, limit, total, statusCounts: { all, ...statusCounts } } };
}

/** Every campaign that matches the filters, not only one page. */
export async function exportCampaigns(user, filters) {
  const { rows, meta } = await listCampaigns(user, {
    ...filters,
    page: 1,
    limit: MAX_EXPORT_ROWS,
  });
  if (meta.total > rows.length) {
    throw conflictError(`More than ${MAX_EXPORT_ROWS} campaigns match. Add a filter`);
  }
  return buildCsv(EXPORT_COLUMNS, rows);
}

/** What a campaign can be linked to: the choices of filters and forms. */
export async function getCampaignOptions(user) {
  const [sources, buyers] = await Promise.all([
    listSourceNames(),
    listBuyerNames({ ownerId: getOwnerId(user) }),
  ]);
  return { sources, buyers };
}

/**
 * Somebody else's campaign gives the same 404 as a missing one. A 403 would confirm
 * that a campaign with this id exists.
 */
export async function getCampaign(user, id, range = getDefaultRange()) {
  const campaign = await campaignRepository.findCampaign(id, range);
  if (!campaign || !canAccess(user, campaign.assignedUser.id)) {
    throw notFoundError('Campaign');
  }
  return campaign;
}

/** The stored campaign, if this user may see it. Also used for its statistics. */
export async function findCampaignOrFail(user, id, client) {
  const campaign = await campaignRepository.findStoredCampaign(id, client);
  if (!campaign || !canAccess(user, campaign.assignedUserId)) {
    throw notFoundError('Campaign');
  }
  return campaign;
}

/** For changes: nobody else can edit the campaign until the transaction ends. */
async function lockCampaign(client, user, id) {
  const [campaign] = await campaignRepository.lockCampaigns(client, [id]);
  if (!campaign || !canAccess(user, campaign.assignedUserId)) {
    throw notFoundError('Campaign');
  }
  return campaign;
}

/**
 * The database checks only that the source and the user exist. That they are suitable
 * for a campaign is a business rule. A field that is not sent is not checked.
 */
async function assertReferences(client, { trafficSourceId, assignedUserId }) {
  const details = [];

  if (trafficSourceId !== undefined) {
    const source = await findTrafficSourceById(client, trafficSourceId);
    if (!source || source.archivedAt) {
      details.push({
        field: 'trafficSourceId',
        message: 'The traffic source does not exist or is archived',
      });
    }
  }
  if (assignedUserId !== undefined) {
    const user = await findUserById(client, assignedUserId);
    if (!user?.isActive || user.role !== 'media_buyer') {
      details.push({
        field: 'assignedUserId',
        message: 'The user must be an active media buyer',
      });
    }
  }
  if (details.length > 0) {
    throw validationError(details);
  }
}

/** Only an administrator decides who works on a campaign. */
function assertCanAssign(user, assignedUserId) {
  if (!isAdmin(user) && assignedUserId !== undefined && assignedUserId !== user.id) {
    throw forbiddenError('You can assign campaigns only to yourself');
  }
}

/** A media buyer may leave the field out: their campaign always belongs to them. */
function getAssignee(user, assignedUserId) {
  assertCanAssign(user, assignedUserId);

  if (assignedUserId === undefined && isAdmin(user)) {
    throw validationError([{ field: 'assignedUserId', message: 'Choose a media buyer' }]);
  }
  return assignedUserId ?? user.id;
}

/** Tells a media buyer about campaigns that somebody else gave to them. */
async function notifyAssignee(client, user, assigneeId, campaigns) {
  if (assigneeId === user.id || campaigns.length === 0) {
    return;
  }
  const isSingle = campaigns.length === 1;
  await insertNotifications(client, [
    {
      userId: assigneeId,
      campaignId: isSingle ? campaigns[0].id : null,
      type: 'campaign_assigned',
      title: isSingle ? 'New campaign for you' : `${campaigns.length} campaigns for you`,
      message: isSingle ? campaigns[0].name : `Assigned by ${user.fullName}`,
      // Every assignment is a new event, even if the campaign has been here before
      dedupeKey: `campaign_assigned:${randomUUID()}`,
    },
  ]);
}

async function insertAndLog(client, user, fields, details) {
  await assertReferences(client, fields);
  const campaign = await campaignRepository.insertCampaign(client, fields);
  await insertCampaignActivity(client, {
    userId: user.id,
    action: 'created',
    items: [campaign],
    details,
  });
  await notifyAssignee(client, user, campaign.assignedUserId, [campaign]);
  return campaign.id;
}

export async function createCampaign(user, input) {
  const fields = { ...input, assignedUserId: getAssignee(user, input.assignedUserId) };
  const id = await withTransaction((client) => insertAndLog(client, user, fields));
  return getCampaign(user, id);
}

/** The copy is a draft without statistics and without a link to an external system. */
export async function duplicateCampaign(user, id) {
  const copyId = await withTransaction(async (client) => {
    const original = await findCampaignOrFail(user, id, client);
    const name =
      original.name.slice(0, MAX_NAME_LENGTH - COPY_SUFFIX.length) + COPY_SUFFIX;

    return insertAndLog(
      client,
      user,
      { ...original, name, status: 'draft' },
      { copyOf: original.id },
    );
  });
  return getCampaign(user, copyId);
}

export async function updateCampaign(user, id, input) {
  assertCanAssign(user, input.assignedUserId);

  await withTransaction(async (client) => {
    const before = await lockCampaign(client, user, id);
    if (before.status === 'archived') {
      throw conflictError('An archived campaign cannot be edited. Restore it first');
    }

    // A form sends all fields. Only a new source or buyer has to be checked: the current
    // buyer may be deactivated by now, and that must not block a new budget.
    await assertReferences(client, {
      trafficSourceId:
        input.trafficSourceId === before.trafficSourceId
          ? undefined
          : input.trafficSourceId,
      assignedUserId:
        input.assignedUserId === before.assignedUserId ? undefined : input.assignedUserId,
    });

    const after = await campaignRepository.updateCampaign(client, id, input);
    // Both rows come from the database, so "150" and "150.00" are already the same
    const fields = Object.keys(input).filter((field) => before[field] !== after[field]);
    if (fields.length === 0) {
      return;
    }

    if (fields.includes('assignedUserId')) {
      await notifyAssignee(client, user, after.assignedUserId, [after]);
    }
    const isOnlyStatus = fields.length === 1 && fields[0] === 'status';
    await insertCampaignActivity(client, {
      userId: user.id,
      action: isOnlyStatus ? 'changed status' : 'updated',
      items: [after],
      details: isOnlyStatus ? { status: after.status } : { fields },
    });
  });
  return getCampaign(user, id);
}

/**
 * Archives all campaigns or none: with one unknown or foreign id nothing changes.
 * Already archived ones are skipped, so a repeated request does no harm.
 * Returns how many campaigns have been archived now.
 */
export async function archiveCampaigns(user, ids) {
  const uniqueIds = [...new Set(ids)];

  return withTransaction(async (client) => {
    const found = await campaignRepository.lockCampaigns(client, uniqueIds);
    const campaigns = found.filter((item) => canAccess(user, item.assignedUserId));
    if (campaigns.length !== uniqueIds.length) {
      throw notFoundError(uniqueIds.length === 1 ? 'Campaign' : 'One of the campaigns');
    }

    const items = campaigns.filter((campaign) => campaign.status !== 'archived');
    await campaignRepository.archiveCampaigns(
      client,
      items.map((campaign) => campaign.id),
    );
    await insertCampaignActivity(client, { userId: user.id, action: 'archived', items });
    return items.length;
  });
}

/**
 * Gives campaigns to another media buyer: all of them or none. Archived ones move too,
 * otherwise a person who left would keep them forever. Returns how many have moved.
 */
export async function assignCampaigns(admin, userId, ids) {
  const uniqueIds = [...new Set(ids)];

  return withTransaction(async (client) => {
    await assertReferences(client, { assignedUserId: userId });
    const buyer = await findUserById(client, userId);
    const campaigns = await campaignRepository.lockCampaigns(client, uniqueIds);
    if (campaigns.length !== uniqueIds.length) {
      throw notFoundError('One of the campaigns');
    }

    const items = campaigns.filter((campaign) => campaign.assignedUserId !== userId);
    await campaignRepository.assignCampaigns(
      client,
      items.map((campaign) => campaign.id),
      userId,
    );
    await insertCampaignActivity(client, {
      userId: admin.id,
      action: 'assigned',
      items,
      details: { assignedTo: buyer.fullName },
    });
    await notifyAssignee(client, admin, userId, items);
    return items.length;
  });
}

export async function restoreCampaign(user, id) {
  await withTransaction(async (client) => {
    const campaign = await lockCampaign(client, user, id);
    if (campaign.status !== 'archived') {
      throw conflictError('The campaign is not archived');
    }
    await campaignRepository.restoreCampaign(client, id);
    await insertCampaignActivity(client, {
      userId: user.id,
      action: 'restored',
      items: [campaign],
    });
  });
  return getCampaign(user, id);
}

export async function listNotes(user, campaignId) {
  await findCampaignOrFail(user, campaignId);
  return noteRepository.listNotes(campaignId);
}

export async function addNote(user, campaignId, body) {
  return withTransaction(async (client) => {
    const campaign = await findCampaignOrFail(user, campaignId, client);
    const note = await noteRepository.insertNote(client, {
      campaignId,
      authorId: user.id,
      body,
    });
    await insertCampaignActivity(client, {
      userId: user.id,
      action: 'added a note',
      items: [campaign],
    });
    return note;
  });
}

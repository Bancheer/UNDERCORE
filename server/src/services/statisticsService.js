import { withTransaction } from '../config/database.js';
import { insertCampaignActivity } from '../repositories/activityLogRepository.js';
import { findStoredCampaign } from '../repositories/campaignRepository.js';
import * as statisticsRepository from '../repositories/statisticsRepository.js';
import { conflictError, notFoundError, validationError } from '../utils/AppError.js';
import { canAccess, getOwnerId } from './access.js';
import { findCampaignOrFail } from './campaignService.js';

/** A visitor sees the ad, then clicks, then buys, so every next number is not bigger. */
export function assertFunnel({ impressions, clicks, conversions }) {
  const details = [];

  if (clicks > impressions) {
    details.push({ field: 'clicks', message: 'Clicks cannot exceed impressions' });
  }
  if (conversions > clicks) {
    details.push({ field: 'conversions', message: 'Conversions cannot exceed clicks' });
  }
  if (details.length > 0) {
    throw validationError(details);
  }
}

export async function listStatistics(user, { page, limit, ...filters }) {
  const { rows, total } = await statisticsRepository.listStatistics({
    ...filters,
    ownerId: getOwnerId(user),
    limit,
    offset: (page - 1) * limit,
  });
  return { rows, meta: { page, limit, total } };
}

export async function listCampaignStatistics(user, campaignId, range) {
  // Without this check an unknown campaign would look like a campaign without statistics
  await findCampaignOrFail(user, campaignId);
  return statisticsRepository.listCampaignStatistics(campaignId, range);
}

export async function addStatistics(user, campaignId, input) {
  assertFunnel(input);

  return withTransaction(async (client) => {
    const campaign = await findCampaignOrFail(user, campaignId, client);
    const statistics = await statisticsRepository.insertManualStatistics(
      client,
      campaignId,
      input,
    );
    if (!statistics) {
      throw conflictError('This day already has manual data. Edit it instead');
    }

    await insertCampaignActivity(client, {
      userId: user.id,
      action: 'added statistics',
      items: [campaign],
      details: { date: input.date },
    });
    return statistics;
  });
}

export async function updateStatistics(user, id, changes) {
  return withTransaction(async (client) => {
    const existing = await statisticsRepository.lockStatistics(client, id);
    // A record has no owner of its own, it belongs to the owner of the campaign
    const campaign = existing && (await findStoredCampaign(existing.campaignId, client));
    if (!campaign || !canAccess(user, campaign.assignedUserId)) {
      throw notFoundError('Statistics record');
    }
    if (existing.dataSource !== 'manual') {
      throw conflictError('Imported data cannot be edited');
    }

    // Only some fields may be sent, so the rule is checked for the final values
    const values = { ...existing, ...changes };
    assertFunnel(values);
    const statistics = await statisticsRepository.updateStatistics(client, id, values);

    // Number(), because the database stores "5" as "5.0000"
    const isChanged = ([field, value]) => Number(existing[field]) !== Number(value);
    if (!Object.entries(changes).some(isChanged)) {
      return statistics;
    }

    await insertCampaignActivity(client, {
      userId: user.id,
      action: 'edited statistics',
      items: [campaign],
      details: { date: existing.date },
    });
    return statistics;
  });
}

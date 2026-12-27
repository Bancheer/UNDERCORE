import { withTransaction } from '../config/database.js';
import { insertCampaignActivity } from '../repositories/activityLogRepository.js';
import { findStoredCampaign } from '../repositories/campaignRepository.js';
import * as statisticsRepository from '../repositories/statisticsRepository.js';
import { conflictError, notFoundError, validationError } from '../utils/AppError.js';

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

export async function listStatistics({ page, limit, ...filters }) {
  const { rows, total } = await statisticsRepository.listStatistics({
    ...filters,
    limit,
    offset: (page - 1) * limit,
  });
  return { rows, meta: { page, limit, total } };
}

export async function listCampaignStatistics(campaignId, range) {
  // Without this check an unknown campaign would look like a campaign without statistics
  if (!(await findStoredCampaign(campaignId))) {
    throw notFoundError('Campaign');
  }
  return statisticsRepository.listCampaignStatistics(campaignId, range);
}

export async function addStatistics(user, campaignId, input) {
  assertFunnel(input);

  return withTransaction(async (client) => {
    const campaign = await findStoredCampaign(campaignId, client);
    if (!campaign) {
      throw notFoundError('Campaign');
    }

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
    if (!existing) {
      throw notFoundError('Statistics record');
    }
    if (existing.dataSource !== 'manual') {
      throw conflictError('Imported data cannot be edited');
    }

    // Only some fields may be sent, so the rule is checked for the final values
    const values = { ...existing, ...changes };
    assertFunnel(values);
    const statistics = await statisticsRepository.updateStatistics(client, id, values);

    const campaign = await findStoredCampaign(existing.campaignId, client);
    await insertCampaignActivity(client, {
      userId: user.id,
      action: 'edited statistics',
      items: [campaign],
      details: { date: existing.date },
    });
    return statistics;
  });
}

import { pool, withTransaction } from '../config/database.js';
import { ProviderError } from '../integrations/ProviderError.js';
import { getProvider, getVariables, hasStatistics } from '../integrations/providers.js';
import { insertActivity } from '../repositories/activityLogRepository.js';
import {
  findIntegration,
  listDueIntegrations,
} from '../repositories/integrationRepository.js';
import * as syncRepository from '../repositories/syncRepository.js';
import { AppError, conflictError, notFoundError } from '../utils/AppError.js';
import { addDays, getToday } from '../utils/dates.js';
import { logger } from '../utils/logger.js';
import { reportScheduledRun } from './alertService.js';
import { PROVIDER_NAMES } from './integrationService.js';
import { sendTestMessage } from './telegramService.js';

/** Conversions arrive late, so the last days are always read again. */
const REPEATED_DAYS = 3;
const FIRST_SYNC_DAYS = 30;
const MAX_SYNC_DAYS = 90;
/** The whole run, with all pages and retries. Must stay below STALE_AFTER of the runs. */
const RUN_TIMEOUT_MS = 2 * 60_000;

const lastDays = (days, today) => ({ from: addDays(today, 1 - days), to: today });

/**
 * Usually the last three days. After a break it goes back to the last successful run,
 * so a server that was off for a week leaves no gap.
 */
export function getSyncRange(lastSuccessDay, today = getToday()) {
  if (!lastSuccessDay) {
    return lastDays(FIRST_SYNC_DAYS, today);
  }
  const usual = lastDays(REPEATED_DAYS, today);
  const oldest = lastDays(MAX_SYNC_DAYS, today);
  const from = [usual.from, addDays(lastSuccessDay, -1)].toSorted()[0];
  return { from: from < oldest.from ? oldest.from : from, to: today };
}

/** The integration and its provider, or an error that explains what is missing. */
async function openProvider(id) {
  const integration = await findIntegration(id);
  if (!integration) {
    throw notFoundError('Integration');
  }
  const { provider: code } = integration;
  if (!hasStatistics(code)) {
    throw conflictError(`${PROVIDER_NAMES[code]} has no statistics`);
  }

  const provider = getProvider(code);
  if (!provider) {
    await syncRepository.setConnectionStatus(pool, id, 'not_configured');
    throw new AppError(
      409,
      'NOT_CONFIGURED',
      `Set ${getVariables(code)} in the environment of the server`,
    );
  }
  return { integration, provider };
}

/** What is safe to store and show. A bug in our code must not look like their failure. */
function toRunError(error) {
  return error instanceof ProviderError
    ? error
    : new AppError(500, 'INTERNAL_ERROR', 'The data could not be saved');
}

export async function testConnection(id) {
  const integration = await findIntegration(id);
  if (integration?.provider === 'telegram') {
    await sendTestMessage(integration);
    return findIntegration(id);
  }

  const { provider } = await openProvider(id);
  try {
    await provider.testConnection();
  } catch (error) {
    if (error instanceof ProviderError) {
      await syncRepository.setConnectionStatus(pool, id, 'unavailable');
    }
    throw error;
  }
  await syncRepository.setConnectionStatus(pool, id, 'connected');
  return findIntegration(id);
}

/** Reads and saves. Returns the number of saved rows and the period. */
async function runSynchronization({ integration, provider, runId }) {
  const { id } = integration;
  const range = getSyncRange(await syncRepository.findLastSuccessDay(id));
  // No transaction is open here: a slow provider must not hold a database connection
  const rows = await provider.getStatistics({
    ...range,
    signal: AbortSignal.timeout(RUN_TIMEOUT_MS),
  });

  return withTransaction(async (client) => {
    const recordsProcessed = await syncRepository.saveProviderStatistics(client, {
      integrationId: id,
      provider: integration.provider,
      rows,
    });
    await syncRepository.finishRun(client, runId, { recordsProcessed });
    await syncRepository.setConnectionStatus(client, id, 'connected');
    return { ...range, recordsProcessed };
  });
}

/**
 * Reads statistics from a provider and saves them. Every run leaves a record in the
 * history, whether it succeeds or not. trigger: "manual" or "schedule".
 */
export async function synchronize(id, { trigger, user }) {
  const { integration, provider } = await openProvider(id);

  await syncRepository.closeInterruptedRuns();
  const runId = await syncRepository.startRun({
    integrationId: id,
    trigger,
    userId: user?.id,
  });
  if (!runId) {
    throw conflictError('A synchronization is already running');
  }
  // A person who pressed the button sees the result on the screen
  const report = (error) =>
    trigger === 'schedule' &&
    reportScheduledRun({
      integrationId: id,
      runId,
      name: PROVIDER_NAMES[integration.provider],
      error,
    });

  let result;
  try {
    result = await runSynchronization({ integration, provider, runId });
  } catch (error) {
    const runError = toRunError(error);
    await syncRepository.finishRun(pool, runId, { error: runError });
    if (error instanceof ProviderError) {
      await syncRepository.setConnectionStatus(pool, id, 'unavailable');
    }
    await report(runError);
    throw error;
  }
  await report();
  logger.info('Synchronization completed', {
    provider: integration.provider,
    trigger,
    ...result,
  });
  return { id: runId, ...result };
}

/**
 * Runs every integration whose time has come, one after another. A failure of one does not
 * stop the others. Returns how many were started.
 */
export async function synchronizeDue() {
  await syncRepository.closeInterruptedRuns();
  const due = await listDueIntegrations();
  // Without a key every run would fail in the same way, so it does not even start
  const ready = due.filter(({ provider }) => getProvider(provider));

  for (const { id, provider } of ready) {
    try {
      await synchronize(id, { trigger: 'schedule' });
    } catch (error) {
      logger.error('Scheduled synchronization failed', { provider, error });
    }
  }
  return ready.length;
}

/** Campaigns of the provider, each with our campaign that is linked to it, or null. */
export async function listProviderCampaigns(id) {
  const { provider } = await openProvider(id);
  const [campaigns, linked] = await Promise.all([
    provider.getCampaigns(),
    syncRepository.listLinkedCampaigns(id),
  ]);
  const byExternalId = new Map(linked.map((item) => [item.externalId, item]));

  return campaigns.map((campaign) => {
    const ours = byExternalId.get(campaign.externalId);
    return { ...campaign, campaign: ours ? { id: ours.id, name: ours.name } : null };
  });
}

async function logLink(client, admin, campaign, externalId) {
  await insertActivity(client, {
    userId: admin.id,
    action: 'updated',
    entityType: 'campaign',
    items: [campaign],
    details: { fields: ['externalId'], externalId },
  });
}

/**
 * Links our campaign to a campaign of the provider and loads its last 30 days at once:
 * a usual run reads only three. The numbers are requested first, so a provider that does
 * not answer changes nothing here.
 */
export async function linkCampaign(admin, id, { externalId, campaignId }) {
  const { integration, provider } = await openProvider(id);
  const rows = await provider.getCampaignStatistics(externalId, {
    ...lastDays(FIRST_SYNC_DAYS, getToday()),
    signal: AbortSignal.timeout(RUN_TIMEOUT_MS),
  });

  return withTransaction(async (client) => {
    const found = await syncRepository.lockCampaignLink(client, {
      campaignId,
      integrationId: id,
      externalId,
    });
    const campaign = found.find((item) => item.id === campaignId);
    if (!campaign) {
      throw notFoundError('Campaign');
    }
    if (campaign.status === 'archived') {
      throw conflictError('An archived campaign cannot be linked. Restore it first');
    }
    if (found.length > 1 || campaign.externalId !== null) {
      throw conflictError('One of these campaigns is already linked');
    }

    await syncRepository.setCampaignLink(client, campaignId, {
      integrationId: id,
      externalId,
    });
    const recordsProcessed = await syncRepository.saveProviderStatistics(client, {
      integrationId: id,
      provider: integration.provider,
      rows,
    });
    await logLink(client, admin, campaign, externalId);
    return { recordsProcessed };
  });
}

/** Works without the provider: an unavailable system must not keep a wrong link. */
export async function unlinkCampaign(admin, id, externalId) {
  await withTransaction(async (client) => {
    const [campaign] = await syncRepository.lockCampaignLink(client, {
      integrationId: id,
      externalId,
    });
    if (!campaign) {
      throw notFoundError('Link');
    }
    await syncRepository.setCampaignLink(client, campaign.id);
    await logLink(client, admin, campaign, null);
  });
}

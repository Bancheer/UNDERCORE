import * as integrationRepository from '../repositories/integrationRepository.js';
import * as integrationService from '../services/integrationService.js';
import * as syncRepository from '../repositories/syncRepository.js';
import * as syncService from '../services/syncService.js';
import { sendSuccess } from '../utils/response.js';

export async function listIntegrations(req, res) {
  sendSuccess(res, await integrationRepository.listIntegrations());
}

export async function listSyncLogs(req, res) {
  const { params, query } = req.valid;
  const { rows, meta } = await integrationService.listSyncLogs(params.id, query);
  sendSuccess(res, rows, { meta });
}

export async function updateIntegration(req, res) {
  const { params, body } = req.valid;
  sendSuccess(res, await integrationService.updateIntegration(req.user, params.id, body));
}

export async function testConnection(req, res) {
  sendSuccess(res, await syncService.testConnection(req.valid.params.id));
}

export async function synchronize(req, res) {
  const run = await syncService.synchronize(req.valid.params.id, {
    trigger: 'manual',
    user: req.user,
  });
  sendSuccess(res, run);
}

export async function listProviderCampaigns(req, res) {
  sendSuccess(res, await syncService.listProviderCampaigns(req.valid.params.id));
}

export async function linkCampaign(req, res) {
  const { params, body } = req.valid;
  sendSuccess(res, await syncService.linkCampaign(req.user, params.id, body), {
    statusCode: 201,
  });
}

export async function unlinkCampaign(req, res) {
  const { params, query } = req.valid;
  await syncService.unlinkCampaign(req.user, params.id, query.externalId);
  res.status(204).end();
}

/** The only fact about integrations that is open to everyone. */
export async function getSyncStatus(req, res) {
  sendSuccess(res, await syncRepository.findLastSuccess());
}

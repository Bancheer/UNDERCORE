import * as integrationRepository from '../repositories/integrationRepository.js';
import * as integrationService from '../services/integrationService.js';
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

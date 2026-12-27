import * as trafficSourceRepository from '../repositories/trafficSourceRepository.js';
import { getOwnerId } from '../services/access.js';
import * as trafficSourceService from '../services/trafficSourceService.js';
import { sendSuccess } from '../utils/response.js';

export async function listTrafficSources(req, res) {
  const sources = await trafficSourceRepository.listTrafficSources({
    ...req.valid.query,
    ownerId: getOwnerId(req.user),
  });
  sendSuccess(res, sources);
}

export async function createTrafficSource(req, res) {
  const source = await trafficSourceService.createSource(req.user, req.valid.body);
  sendSuccess(res, source, { statusCode: 201 });
}

export async function updateTrafficSource(req, res) {
  const { params, body } = req.valid;
  sendSuccess(res, await trafficSourceService.renameSource(req.user, params.id, body));
}

export async function archiveTrafficSource(req, res) {
  await trafficSourceService.setSourceArchived(req.user, req.valid.params.id, true);
  res.status(204).end();
}

export async function restoreTrafficSource(req, res) {
  const { id } = req.valid.params;
  sendSuccess(res, await trafficSourceService.setSourceArchived(req.user, id, false));
}

import * as trafficSourceRepository from '../repositories/trafficSourceRepository.js';
import { getOwnerId } from '../services/access.js';
import { sendSuccess } from '../utils/response.js';

export async function listTrafficSources(req, res) {
  const sources = await trafficSourceRepository.listTrafficSources({
    ...req.valid.query,
    ownerId: getOwnerId(req.user),
  });
  sendSuccess(res, sources);
}

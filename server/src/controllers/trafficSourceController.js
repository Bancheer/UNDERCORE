import * as trafficSourceRepository from '../repositories/trafficSourceRepository.js';
import { sendSuccess } from '../utils/response.js';

export async function listTrafficSources(req, res) {
  sendSuccess(res, await trafficSourceRepository.listTrafficSources(req.valid.query));
}

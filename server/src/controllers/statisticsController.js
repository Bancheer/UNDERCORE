import * as statisticsService from '../services/statisticsService.js';
import { sendSuccess } from '../utils/response.js';

export async function listStatistics(req, res) {
  const { rows, meta } = await statisticsService.listStatistics(
    req.user,
    req.valid.query,
  );
  sendSuccess(res, rows, { meta });
}

export async function updateStatistics(req, res) {
  const { params, body } = req.valid;
  sendSuccess(res, await statisticsService.updateStatistics(req.user, params.id, body));
}

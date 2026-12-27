import { getOwnerId } from '../services/access.js';
import * as reportService from '../services/reportService.js';
import { sendCsv, sendSuccess } from '../utils/response.js';

function getFilters(req) {
  return { ...req.valid.query, ownerId: getOwnerId(req.user) };
}

export async function getReport(req, res) {
  sendSuccess(res, await reportService.getReport(getFilters(req)));
}

export async function exportReport(req, res) {
  const filters = getFilters(req);
  const csv = await reportService.exportReport(filters);
  sendCsv(res, `undercore-${filters.groupBy}_${filters.from}_${filters.to}.csv`, csv);
}

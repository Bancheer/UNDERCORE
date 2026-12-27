import { getDailyTotals, getSourceTotals } from '../repositories/dashboardRepository.js';
import * as dashboardService from '../services/dashboardService.js';
import { sendSuccess } from '../utils/response.js';

export async function getSummary(req, res) {
  sendSuccess(res, await dashboardService.getSummary(req.valid.query));
}

/** The chart and the sources have no business rules, so there is no service for them. */
export async function getChart(req, res) {
  sendSuccess(res, await getDailyTotals(req.valid.query));
}

export async function getSources(req, res) {
  sendSuccess(res, await getSourceTotals(req.valid.query));
}

export async function getTopCampaigns(req, res) {
  sendSuccess(res, await dashboardService.getTopCampaigns(req.valid.query));
}

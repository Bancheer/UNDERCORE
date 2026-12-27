import { getDailyTotals, getSourceTotals } from '../repositories/dashboardRepository.js';
import { getOwnerId } from '../services/access.js';
import * as dashboardService from '../services/dashboardService.js';
import { sendSuccess } from '../utils/response.js';

/** A media buyer gets the same dashboard, built only from their own campaigns. */
function getFilters(req) {
  return { ...req.valid.query, ownerId: getOwnerId(req.user) };
}

export async function getSummary(req, res) {
  sendSuccess(res, await dashboardService.getSummary(getFilters(req)));
}

export async function getTrend(req, res) {
  sendSuccess(res, await dashboardService.getTrend(getFilters(req)));
}

/** The chart and the sources have no business rules, so there is no service for them. */
export async function getChart(req, res) {
  sendSuccess(res, await getDailyTotals(getFilters(req)));
}

export async function getSources(req, res) {
  sendSuccess(res, await getSourceTotals(getFilters(req)));
}

export async function getTopCampaigns(req, res) {
  sendSuccess(res, await dashboardService.getTopCampaigns(getFilters(req)));
}

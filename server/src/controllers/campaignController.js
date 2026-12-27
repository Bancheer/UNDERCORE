import * as campaignService from '../services/campaignService.js';
import * as statisticsService from '../services/statisticsService.js';
import { sendCsv, sendSuccess } from '../utils/response.js';

/*
 * A controller translates between HTTP and services: takes checked values from
 * req.valid, calls one service function and chooses the status of the answer.
 */

export async function listCampaigns(req, res) {
  const { rows, meta } = await campaignService.listCampaigns(req.user, req.valid.query);
  sendSuccess(res, rows, { meta });
}

export async function exportCampaigns(req, res) {
  const { query } = req.valid;
  const csv = await campaignService.exportCampaigns(req.user, query);
  sendCsv(res, `undercore-campaigns_${query.from}_${query.to}.csv`, csv);
}

export async function getOptions(req, res) {
  sendSuccess(res, await campaignService.getCampaignOptions(req.user));
}

export async function getCampaign(req, res) {
  const { params, query } = req.valid;
  sendSuccess(res, await campaignService.getCampaign(req.user, params.id, query));
}

export async function createCampaign(req, res) {
  const campaign = await campaignService.createCampaign(req.user, req.valid.body);
  sendSuccess(res, campaign, { statusCode: 201 });
}

export async function updateCampaign(req, res) {
  const { params, body } = req.valid;
  sendSuccess(res, await campaignService.updateCampaign(req.user, params.id, body));
}

/** DELETE archives: rows are never removed, so old reports do not change. */
export async function archiveCampaign(req, res) {
  await campaignService.archiveCampaigns(req.user, [req.valid.params.id]);
  res.status(204).end();
}

export async function bulkArchive(req, res) {
  const archived = await campaignService.archiveCampaigns(req.user, req.valid.body.ids);
  sendSuccess(res, { archived });
}

export async function restoreCampaign(req, res) {
  sendSuccess(res, await campaignService.restoreCampaign(req.user, req.valid.params.id));
}

export async function duplicateCampaign(req, res) {
  const copy = await campaignService.duplicateCampaign(req.user, req.valid.params.id);
  sendSuccess(res, copy, { statusCode: 201 });
}

export async function listStatistics(req, res) {
  const { params, query } = req.valid;
  const rows = await statisticsService.listCampaignStatistics(req.user, params.id, query);
  sendSuccess(res, rows);
}

export async function addStatistics(req, res) {
  const { params, body } = req.valid;
  const statistics = await statisticsService.addStatistics(req.user, params.id, body);
  sendSuccess(res, statistics, { statusCode: 201 });
}

export async function listNotes(req, res) {
  sendSuccess(res, await campaignService.listNotes(req.user, req.valid.params.id));
}

export async function addNote(req, res) {
  const { params, body } = req.valid;
  const note = await campaignService.addNote(req.user, params.id, body.body);
  sendSuccess(res, note, { statusCode: 201 });
}

import * as settingsService from '../services/settingsService.js';
import { sendSuccess } from '../utils/response.js';

export async function getSettings(req, res) {
  sendSuccess(res, await settingsService.getSettings(req.user));
}

export async function updateAlerts(req, res) {
  sendSuccess(res, await settingsService.updateAlerts(req.user, req.valid.body));
}

export async function updatePreferences(req, res) {
  sendSuccess(res, await settingsService.updatePreferences(req.user, req.valid.body));
}

import * as userRepository from '../repositories/userRepository.js';
import * as campaignService from '../services/campaignService.js';
import * as userService from '../services/userService.js';
import { sendSuccess } from '../utils/response.js';

export async function listUsers(req, res) {
  sendSuccess(res, await userRepository.listUsers(req.valid.query));
}

export async function getUser(req, res) {
  sendSuccess(res, await userService.getUser(req.valid.params.id));
}

export async function createUser(req, res) {
  const user = await userService.createUser(req.user, req.valid.body);
  sendSuccess(res, user, { statusCode: 201 });
}

export async function updateUser(req, res) {
  const { params, body } = req.valid;
  sendSuccess(res, await userService.updateUser(req.user, params.id, body));
}

export async function assignCampaigns(req, res) {
  const { params, body } = req.valid;
  const assigned = await campaignService.assignCampaigns(req.user, params.id, body.ids);
  sendSuccess(res, { assigned });
}

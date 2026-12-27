import * as userRepository from '../repositories/userRepository.js';
import * as userService from '../services/userService.js';
import { sendSuccess } from '../utils/response.js';

export async function listUsers(req, res) {
  sendSuccess(res, await userRepository.listUsers());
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

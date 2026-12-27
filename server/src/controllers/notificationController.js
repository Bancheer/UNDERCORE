import * as notificationRepository from '../repositories/notificationRepository.js';
import { notFoundError } from '../utils/AppError.js';
import { sendSuccess } from '../utils/response.js';

export async function listNotifications(req, res) {
  const { page, limit, ...filters } = req.valid.query;
  const { rows, total, unread } = await notificationRepository.listNotifications({
    ...filters,
    userId: req.user.id,
    limit,
    offset: (page - 1) * limit,
  });
  sendSuccess(res, rows, { meta: { page, limit, total, unread } });
}

export async function markRead(req, res) {
  if (!(await notificationRepository.markRead(req.user.id, req.valid.params.id))) {
    throw notFoundError('Notification');
  }
  res.status(204).end();
}

export async function markAllRead(req, res) {
  const updated = await notificationRepository.markAllRead(req.user.id);
  sendSuccess(res, { updated });
}

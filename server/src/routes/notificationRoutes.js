import { Router } from 'express';
import * as controller from '../controllers/notificationController.js';
import { validate } from '../middleware/validate.js';
import { idParams } from '../validators/common.js';
import { notificationListQuery } from '../validators/notificationSchemas.js';

export const notificationRoutes = Router();

notificationRoutes.get(
  '/',
  validate({ query: notificationListQuery }),
  controller.listNotifications,
);
notificationRoutes.patch('/read-all', controller.markAllRead);
notificationRoutes.patch(
  '/:id/read',
  validate({ params: idParams }),
  controller.markRead,
);

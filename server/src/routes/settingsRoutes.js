import { Router } from 'express';
import * as controller from '../controllers/settingsController.js';
import { validate } from '../middleware/validate.js';
import { alertSettingsBody, preferencesBody } from '../validators/settingsSchemas.js';

export const settingsRoutes = Router();

settingsRoutes.get('/', controller.getSettings);
settingsRoutes.patch(
  '/alerts',
  validate({ body: alertSettingsBody }),
  controller.updateAlerts,
);
settingsRoutes.patch(
  '/preferences',
  validate({ body: preferencesBody }),
  controller.updatePreferences,
);

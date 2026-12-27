import { Router } from 'express';
import * as controller from '../controllers/integrationController.js';
import { validate } from '../middleware/validate.js';
import { idParams } from '../validators/common.js';
import {
  syncLogsQuery,
  updateIntegrationBody,
} from '../validators/integrationSchemas.js';

/** Only for administrators, see app.js. */
export const integrationRoutes = Router();

const params = idParams;

integrationRoutes.get('/', controller.listIntegrations);
integrationRoutes.patch(
  '/:id',
  validate({ params, body: updateIntegrationBody }),
  controller.updateIntegration,
);
integrationRoutes.get(
  '/:id/logs',
  validate({ params, query: syncLogsQuery }),
  controller.listSyncLogs,
);

import { Router } from 'express';
import * as controller from '../controllers/integrationController.js';
import { refuseDemo } from '../middleware/requireAuth.js';
import { validate } from '../middleware/validate.js';
import { idParams } from '../validators/common.js';
import {
  linkBody,
  linkQuery,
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
integrationRoutes.post('/:id/test', validate({ params }), controller.testConnection);
integrationRoutes.post('/:id/sync', validate({ params }), controller.synchronize);

// Which campaign of the provider is which campaign here
integrationRoutes.get(
  '/:id/campaigns',
  refuseDemo, // it asks the provider with the real key
  validate({ params }),
  controller.listProviderCampaigns,
);
integrationRoutes.post(
  '/:id/links',
  validate({ params, body: linkBody }),
  controller.linkCampaign,
);
integrationRoutes.delete(
  '/:id/links',
  validate({ params, query: linkQuery }),
  controller.unlinkCampaign,
);

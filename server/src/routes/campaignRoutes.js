import { Router } from 'express';
import * as controller from '../controllers/campaignController.js';
import { validate } from '../middleware/validate.js';
import {
  campaignIdsBody,
  campaignExportQuery,
  campaignListQuery,
  createCampaignBody,
  createNoteBody,
  updateCampaignBody,
} from '../validators/campaignSchemas.js';
import { idParams, queryWithRange } from '../validators/common.js';
import { createStatisticsBody } from '../validators/statisticsSchemas.js';

export const campaignRoutes = Router();

const params = idParams;
const query = queryWithRange();

campaignRoutes.get('/', validate({ query: campaignListQuery }), controller.listCampaigns);
campaignRoutes.post(
  '/',
  validate({ body: createCampaignBody }),
  controller.createCampaign,
);
campaignRoutes.post(
  '/bulk-archive',
  validate({ body: campaignIdsBody }),
  controller.bulkArchive,
);

// Fixed words must stand before "/:id", otherwise Express would take them for an id
campaignRoutes.get(
  '/export',
  validate({ query: campaignExportQuery }),
  controller.exportCampaigns,
);
campaignRoutes.get('/options', controller.getOptions);

campaignRoutes.get('/:id', validate({ params, query }), controller.getCampaign);
campaignRoutes.patch(
  '/:id',
  validate({ params, body: updateCampaignBody }),
  controller.updateCampaign,
);
campaignRoutes.delete('/:id', validate({ params }), controller.archiveCampaign);
campaignRoutes.post('/:id/restore', validate({ params }), controller.restoreCampaign);
campaignRoutes.post('/:id/duplicate', validate({ params }), controller.duplicateCampaign);

campaignRoutes.get(
  '/:id/statistics',
  validate({ params, query }),
  controller.listStatistics,
);
campaignRoutes.post(
  '/:id/statistics',
  validate({ params, body: createStatisticsBody }),
  controller.addStatistics,
);

campaignRoutes.get('/:id/notes', validate({ params }), controller.listNotes);
campaignRoutes.post(
  '/:id/notes',
  validate({ params, body: createNoteBody }),
  controller.addNote,
);

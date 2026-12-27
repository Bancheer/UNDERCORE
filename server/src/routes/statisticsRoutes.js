import { Router } from 'express';
import * as controller from '../controllers/statisticsController.js';
import { validate } from '../middleware/validate.js';
import { idParams } from '../validators/common.js';
import {
  statisticsListQuery,
  updateStatisticsBody,
} from '../validators/statisticsSchemas.js';

export const statisticsRoutes = Router();

statisticsRoutes.get(
  '/',
  validate({ query: statisticsListQuery }),
  controller.listStatistics,
);
statisticsRoutes.patch(
  '/:id',
  validate({ params: idParams, body: updateStatisticsBody }),
  controller.updateStatistics,
);

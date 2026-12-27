import { Router } from 'express';
import * as controller from '../controllers/dashboardController.js';
import { validate } from '../middleware/validate.js';
import { dashboardQuery, topCampaignsQuery } from '../validators/dashboardSchemas.js';

export const dashboardRoutes = Router();

const validateQuery = validate({ query: dashboardQuery });

dashboardRoutes.get('/summary', validateQuery, controller.getSummary);
dashboardRoutes.get('/chart', validateQuery, controller.getChart);
dashboardRoutes.get('/trend', validateQuery, controller.getTrend);
dashboardRoutes.get('/sources', validateQuery, controller.getSources);
dashboardRoutes.get(
  '/top-campaigns',
  validate({ query: topCampaignsQuery }),
  controller.getTopCampaigns,
);

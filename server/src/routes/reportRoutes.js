import { Router } from 'express';
import * as controller from '../controllers/reportController.js';
import { validate } from '../middleware/validate.js';
import { reportExportQuery, reportQuery } from '../validators/reportSchemas.js';

export const reportRoutes = Router();

reportRoutes.get('/', validate({ query: reportQuery }), controller.getReport);
reportRoutes.get(
  '/export',
  validate({ query: reportExportQuery }),
  controller.exportReport,
);

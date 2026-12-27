import { Router } from 'express';
import * as controller from '../controllers/trafficSourceController.js';
import { requireRole } from '../middleware/requireAuth.js';
import { validate } from '../middleware/validate.js';
import { idParams, queryWithRange } from '../validators/common.js';
import { trafficSourceBody } from '../validators/trafficSourceSchemas.js';

export const trafficSourceRoutes = Router();

const params = idParams;

trafficSourceRoutes.get(
  '/',
  validate({ query: queryWithRange() }),
  controller.listTrafficSources,
);

// Everyone reads the sources, but only an administrator changes them.
trafficSourceRoutes.use(requireRole('admin'));

trafficSourceRoutes.post(
  '/',
  validate({ body: trafficSourceBody }),
  controller.createTrafficSource,
);
trafficSourceRoutes.patch(
  '/:id',
  validate({ params, body: trafficSourceBody }),
  controller.updateTrafficSource,
);
trafficSourceRoutes.delete('/:id', validate({ params }), controller.archiveTrafficSource);
trafficSourceRoutes.post(
  '/:id/restore',
  validate({ params }),
  controller.restoreTrafficSource,
);

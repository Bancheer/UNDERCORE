import { Router } from 'express';
import { listTrafficSources } from '../controllers/trafficSourceController.js';
import { validate } from '../middleware/validate.js';
import { queryWithRange } from '../validators/common.js';

export const trafficSourceRoutes = Router();

trafficSourceRoutes.get('/', validate({ query: queryWithRange() }), listTrafficSources);

import { Router } from 'express';
import { listActivity } from '../controllers/activityController.js';
import { validate } from '../middleware/validate.js';
import { activityListQuery } from '../validators/activitySchemas.js';

export const activityRoutes = Router();

activityRoutes.get('/', validate({ query: activityListQuery }), listActivity);

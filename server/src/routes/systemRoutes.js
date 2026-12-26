import { Router } from 'express';
import { getHealth, getReadiness } from '../controllers/systemController.js';

export const systemRoutes = Router();

systemRoutes.get('/health', getHealth);
systemRoutes.get('/ready', getReadiness);

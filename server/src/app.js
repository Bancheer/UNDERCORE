import express from 'express';
import helmet from 'helmet';
import { errorHandler } from './middleware/errorHandler.js';
import { notFound } from './middleware/notFound.js';
import { requestId } from './middleware/requestId.js';
import { requestLogger } from './middleware/requestLogger.js';
import { temporaryUser } from './middleware/temporaryUser.js';
import { campaignRoutes } from './routes/campaignRoutes.js';
import { dashboardRoutes } from './routes/dashboardRoutes.js';
import { statisticsRoutes } from './routes/statisticsRoutes.js';
import { systemRoutes } from './routes/systemRoutes.js';
import { trafficSourceRoutes } from './routes/trafficSourceRoutes.js';

/**
 * Builds the Express application without opening a port.
 * server.js starts it for real, and tests call it directly.
 */
export function createApp() {
  const app = express();

  // The order matters: every request goes through this list from top to bottom.
  app.use(requestId);
  app.use(requestLogger);
  app.use(helmet());
  app.use(express.json({ limit: '100kb' }));

  app.use('/api/v1', systemRoutes);

  // These routes work with data and need a user. Phase 4 puts a real login here.
  app.use('/api/v1/campaigns', temporaryUser, campaignRoutes);
  app.use('/api/v1/statistics', temporaryUser, statisticsRoutes);
  app.use('/api/v1/dashboard', temporaryUser, dashboardRoutes);
  app.use('/api/v1/traffic-sources', temporaryUser, trafficSourceRoutes);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}

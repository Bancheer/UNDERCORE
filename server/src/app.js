import cookieParser from 'cookie-parser';
import express from 'express';
import helmet from 'helmet';
import { getSyncStatus } from './controllers/integrationController.js';
import { errorHandler } from './middleware/errorHandler.js';
import { notFound } from './middleware/notFound.js';
import { requestId } from './middleware/requestId.js';
import { requestLogger } from './middleware/requestLogger.js';
import { requireAuth, requireRole } from './middleware/requireAuth.js';
import { verifyOrigin } from './middleware/verifyOrigin.js';
import { activityRoutes } from './routes/activityRoutes.js';
import { authRoutes } from './routes/authRoutes.js';
import { campaignRoutes } from './routes/campaignRoutes.js';
import { dashboardRoutes } from './routes/dashboardRoutes.js';
import { integrationRoutes } from './routes/integrationRoutes.js';
import { notificationRoutes } from './routes/notificationRoutes.js';
import { reportRoutes } from './routes/reportRoutes.js';
import { settingsRoutes } from './routes/settingsRoutes.js';
import { statisticsRoutes } from './routes/statisticsRoutes.js';
import { systemRoutes } from './routes/systemRoutes.js';
import { trafficSourceRoutes } from './routes/trafficSourceRoutes.js';
import { userRoutes } from './routes/userRoutes.js';
import { createWebApp } from './webApp.js';

/**
 * Builds the Express application without opening a port.
 * server.js starts it for real, and tests call it directly.
 *
 * webAppFolder is the folder with the built React application. Without it the server
 * answers only to API requests, as during development.
 */
export function createApp({ webAppFolder } = {}) {
  const app = express();

  // The order matters: every request goes through this list from top to bottom.
  app.use(requestId);
  app.use(requestLogger);
  app.use(helmet());
  app.use(verifyOrigin);
  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());

  app.use('/api/v1', systemRoutes);

  app.use('/api/v1/auth', authRoutes);

  // Everything below works only for people who are signed in.
  app.use('/api/v1/campaigns', requireAuth, campaignRoutes);
  app.use('/api/v1/statistics', requireAuth, statisticsRoutes);
  app.use('/api/v1/dashboard', requireAuth, dashboardRoutes);
  app.use('/api/v1/reports', requireAuth, reportRoutes);
  app.use('/api/v1/traffic-sources', requireAuth, trafficSourceRoutes);
  app.use('/api/v1/activity-logs', requireAuth, activityRoutes);
  app.use('/api/v1/notifications', requireAuth, notificationRoutes);
  app.use('/api/v1/settings', requireAuth, settingsRoutes);
  app.get('/api/v1/sync-status', requireAuth, getSyncStatus);

  // Only for administrators
  app.use('/api/v1/users', requireAuth, requireRole('admin'), userRoutes);
  app.use('/api/v1/integrations', requireAuth, requireRole('admin'), integrationRoutes);

  if (webAppFolder) {
    app.use(createWebApp(webAppFolder));
  }

  app.use(notFound);
  app.use(errorHandler);

  return app;
}

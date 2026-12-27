import cookieParser from 'cookie-parser';
import express from 'express';
import helmet from 'helmet';
import { env } from './config/env.js';
import { errorHandler } from './middleware/errorHandler.js';
import { notFound } from './middleware/notFound.js';
import { requestId } from './middleware/requestId.js';
import { requestLogger } from './middleware/requestLogger.js';
import { requireAuth, requireRole } from './middleware/requireAuth.js';
import { verifyOrigin } from './middleware/verifyOrigin.js';
import { authRoutes } from './routes/authRoutes.js';
import { campaignRoutes } from './routes/campaignRoutes.js';
import { dashboardRoutes } from './routes/dashboardRoutes.js';
import { statisticsRoutes } from './routes/statisticsRoutes.js';
import { systemRoutes } from './routes/systemRoutes.js';
import { trafficSourceRoutes } from './routes/trafficSourceRoutes.js';
import { userRoutes } from './routes/userRoutes.js';

/**
 * Builds the Express application without opening a port.
 * server.js starts it for real, and tests call it directly.
 */
export function createApp() {
  const app = express();

  // Behind a proxy every request seems to come from the proxy. This tells Express how many
  // proxies to trust, so req.ip is the address of the visitor. The login limit needs it.
  app.set('trust proxy', env.trustProxyHops);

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
  app.use('/api/v1/traffic-sources', requireAuth, trafficSourceRoutes);
  app.use('/api/v1/users', requireAuth, requireRole('admin'), userRoutes);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}

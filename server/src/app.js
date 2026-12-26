import express from 'express';
import helmet from 'helmet';
import { errorHandler } from './middleware/errorHandler.js';
import { notFound } from './middleware/notFound.js';
import { requestId } from './middleware/requestId.js';
import { requestLogger } from './middleware/requestLogger.js';
import { systemRoutes } from './routes/systemRoutes.js';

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

  app.use(notFound);
  app.use(errorHandler);

  return app;
}

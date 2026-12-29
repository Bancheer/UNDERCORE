import { fileURLToPath } from 'node:url';
import { createApp } from './app.js';
import { closeDatabase } from './config/database.js';
import { env } from './config/env.js';
import { startDemo, startJobs, stopJobs } from './jobs/scheduler.js';
import { logger } from './utils/logger.js';

const SHUTDOWN_TIMEOUT_MS = 10_000;
const WEB_APP_FOLDER = fileURLToPath(new URL('../../client/dist', import.meta.url));

const app = createApp({
  webAppFolder: env.nodeEnv === 'production' ? WEB_APP_FOLDER : undefined,
});

const server = app.listen(env.port, (error) => {
  // Express passes startup errors here, for example EADDRINUSE (the port is taken).
  if (error) {
    logger.error('Server failed to start', { error });
    process.exit(1);
  }
  logger.info('Server started', { port: env.port, nodeEnv: env.nodeEnv });
  if (env.jobs.isEnabled) {
    startJobs();
  }
  if (env.isDemoEnabled) {
    startDemo();
  }
});

let isShuttingDown = false;

/** Finishes current requests and jobs, closes database connections, then exits. */
function shutDown(signal) {
  if (isShuttingDown) {
    return;
  }
  isShuttingDown = true;
  logger.info('Shutting down', { signal });

  // Safety net: exit anyway if a request or a connection hangs.
  // unref() lets the process exit earlier when nothing else is running.
  setTimeout(() => {
    logger.error('Shutdown timed out');
    process.exit(1);
  }, SHUTDOWN_TIMEOUT_MS).unref();

  server.close(async () => {
    try {
      await stopJobs();
      await closeDatabase();
      logger.info('Shutdown completed');
      process.exit(0);
    } catch (error) {
      logger.error('Shutdown failed', { error });
      process.exit(1);
    }
  });
}

process.on('SIGINT', shutDown); // Ctrl+C in a terminal
process.on('SIGTERM', shutDown); // Stop command from Docker or a hosting platform

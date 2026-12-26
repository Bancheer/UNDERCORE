import packageJson from '../../package.json' with { type: 'json' };
import { checkDatabaseConnection } from '../config/database.js';
import { AppError } from '../utils/AppError.js';
import { sendSuccess } from '../utils/response.js';

/** Liveness: the process is running and can answer. Does not touch the database. */
export function getHealth(req, res) {
  sendSuccess(res, {
    status: 'ok',
    version: packageJson.version,
    uptimeSeconds: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
  });
}

/** Readiness: the process can do useful work, which requires the database. */
export async function getReadiness(req, res) {
  try {
    await checkDatabaseConnection();
  } catch (error) {
    throw new AppError(503, 'DATABASE_UNAVAILABLE', 'The database is not available', {
      cause: error,
    });
  }

  sendSuccess(res, { status: 'ready', checks: { database: 'up' } });
}

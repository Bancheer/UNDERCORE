import pg from 'pg';
import { env } from './env.js';
import { logger } from '../utils/logger.js';

/**
 * One pool for the whole process. A pool keeps several open connections and lends
 * them to queries, because opening a new connection for every request is slow.
 */
export const pool = new pg.Pool({
  connectionString: env.databaseUrl,
  max: env.databasePoolMax,
  connectionTimeoutMillis: 5_000,
  idleTimeoutMillis: 30_000,
});

// An idle connection can break, for example when PostgreSQL restarts.
// Without this listener Node.js would treat the event as fatal and exit.
pool.on('error', (error) => {
  logger.error('Idle database connection failed', { error });
});

/** Resolves when PostgreSQL answers, rejects when it does not. */
export async function checkDatabaseConnection() {
  await pool.query('SELECT 1');
}

export async function closeDatabase() {
  await pool.end();
}

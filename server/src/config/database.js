import pg from 'pg';
import { env } from './env.js';
import { logger } from '../utils/logger.js';

/*
 * PostgreSQL sends every value as text, and pg decides what it becomes in JavaScript.
 * Two of its default choices do not suit this project:
 * - BIGINT becomes a string, because it can exceed Number.MAX_SAFE_INTEGER. Our ids and
 *   counters are far below that limit, so ordinary numbers are more convenient.
 * - DATE becomes a Date at local midnight, which can shift the day in another timezone.
 *   A reporting day must stay the text "2026-01-15".
 * NUMERIC keeps the default: a string, because a Number would lose exact cents.
 */
pg.types.setTypeParser(pg.types.builtins.INT8, Number);
pg.types.setTypeParser(pg.types.builtins.DATE, (text) => text);

/**
 * One pool for the whole process. A pool keeps several open connections and lends
 * them to queries, because opening a new connection for every request is slow.
 */
export const pool = new pg.Pool({
  connectionString: env.databaseUrl,
  max: env.databasePoolMax,
  connectionTimeoutMillis: 5_000,
  idleTimeoutMillis: 30_000,
  // CURRENT_DATE and date_trunc() depend on the timezone of the connection
  options: '-c timezone=UTC',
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

/**
 * Runs several queries as one unit: either all changes are saved or none of them.
 * The work must use the given client, because a transaction belongs to one connection,
 * while pool.query() may take a different connection every time.
 */
export async function withTransaction(work) {
  const client = await pool.connect();
  let connectionError;

  try {
    await client.query('BEGIN');
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    try {
      await client.query('ROLLBACK');
    } catch (rollbackError) {
      connectionError = rollbackError;
    }
    throw error;
  } finally {
    // With an error the pool closes this connection instead of lending it again
    client.release(connectionError);
  }
}

export async function closeDatabase() {
  await pool.end();
}

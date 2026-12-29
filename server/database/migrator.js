import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { pool, withTransaction } from '../src/config/database.js';

const MIGRATIONS_URL = new URL('./migrations/', import.meta.url);

// Any constant number works, as long as every copy of the application uses the same one
const MIGRATION_LOCK_ID = 7_261_001;

/** Reads migration files in the order of their numbers: 001_, 002_, 003_... */
export async function readMigrationFiles(directoryUrl = MIGRATIONS_URL) {
  const fileNames = (await readdir(directoryUrl))
    .filter((fileName) => fileName.endsWith('.sql'))
    .sort();

  return Promise.all(
    fileNames.map(async (name) => {
      const text = await readFile(new URL(name, directoryUrl), 'utf8');
      // Windows editors may save CRLF line endings, which must not change the checksum
      const sql = text.replaceAll('\r\n', '\n');
      return { name, sql, checksum: createHash('sha256').update(sql).digest('hex') };
    }),
  );
}

/** Returns applied migrations as a Map: file name -> { checksum, applied_at }. */
async function readAppliedMigrations(client) {
  const { rows } = await client.query(
    'SELECT name, checksum, applied_at FROM schema_migrations',
  );
  return new Map(rows.map((row) => [row.name, row]));
}

/**
 * Applies the migrations that this database has not seen yet and returns their names.
 * Everything happens in one transaction, so an error in any file leaves the database
 * exactly as it was before.
 */
export async function runMigrations(files) {
  const migrations = files ?? (await readMigrationFiles());

  return withTransaction(async (client) => {
    // If two servers start together, the second one waits here for the first.
    // PostgreSQL releases the lock at the end of the transaction.
    await client.query('SELECT pg_advisory_xact_lock($1)', [MIGRATION_LOCK_ID]);
    return applyMigrations(client, migrations);
  });
}

/** The same inside a transaction that is already open. */
export async function applyMigrations(client, migrations) {
  await client.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      name       TEXT PRIMARY KEY,
      checksum   TEXT NOT NULL,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `);

  const applied = await readAppliedMigrations(client);
  const newNames = [];

  for (const { name, sql, checksum } of migrations) {
    if (applied.has(name)) {
      if (applied.get(name).checksum !== checksum) {
        throw new Error(
          `${name} was changed after it had been applied. ` +
            'Restore the file and put the change into a new migration',
        );
      }
      continue;
    }

    try {
      await client.query(sql);
    } catch (error) {
      throw new Error(`${name} failed: ${error.message}`, { cause: error });
    }
    await client.query('INSERT INTO schema_migrations (name, checksum) VALUES ($1, $2)', [
      name,
      checksum,
    ]);
    newNames.push(name);
  }
  return newNames;
}

/** Lists all migration files. appliedAt is null for those that are still waiting. */
export async function getMigrationStatus() {
  const files = await readMigrationFiles();
  const { rows } = await pool.query(
    `SELECT to_regclass('schema_migrations') IS NOT NULL AS "isInitialized"`,
  );
  const applied = rows[0].isInitialized ? await readAppliedMigrations(pool) : new Map();

  return files.map(({ name }) => ({
    name,
    appliedAt: applied.get(name)?.applied_at ?? null,
  }));
}

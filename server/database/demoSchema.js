import { randomBytes } from 'node:crypto';
import { DEMO_SCHEMA, withTransaction } from '../src/config/database.js';
import { hashPassword } from '../src/services/passwords.js';
import { applyMigrations, readMigrationFiles } from './migrator.js';
import { createDemoData } from './seeds/demoData.js';
import { insertDemoData } from './seeds/seed.js';

// Any constant number, but not the one of the migrations
const DEMO_LOCK_ID = 7_261_002;

/**
 * Builds the data of the public demo from nothing, with dates counted from "now".
 *
 * Unlike db:seed it is safe in production: it works only inside the schema of the demo, and
 * the schema "public" with real data is not mentioned here at all. One transaction, so
 * visitors see either the old data or the new, never a half.
 */
export async function rebuildDemoSchema(now = new Date()) {
  const migrations = await readMigrationFiles();
  const data = createDemoData(now);
  // Nobody signs in with a password here, but the column must hold a real hash.
  // The password is random and forgotten at once.
  const passwordHash = await hashPassword(randomBytes(32).toString('base64url'));
  const users = data.users.map((user) => ({ ...user, password_hash: passwordHash }));

  await withTransaction(async (client) => {
    await client.query('SELECT pg_advisory_xact_lock($1)', [DEMO_LOCK_ID]);
    await client.query(`DROP SCHEMA IF EXISTS ${DEMO_SCHEMA} CASCADE`);
    await client.query(`CREATE SCHEMA ${DEMO_SCHEMA}`);
    // From here "users" means the table of the demo. LOCAL: only until the transaction
    // ends, then the connection returns to the pool with its usual setting.
    await client.query(`SET LOCAL search_path TO ${DEMO_SCHEMA}`);
    await applyMigrations(client, migrations);
    await insertDemoData(client, { ...data, users });
  });
  return data.campaigns.length;
}

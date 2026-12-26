import { pool } from '../src/config/database.js';
import { env } from '../src/config/env.js';
import { assertDemoDataAllowed } from './demoGuard.js';
import { runMigrations } from './migrator.js';

/** Deletes every table with all data, then builds an empty structure again. */
export async function resetDatabase() {
  assertDemoDataAllowed(env);
  await pool.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public');
  await runMigrations();
}

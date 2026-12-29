import { withTransaction } from '../../src/config/database.js';
import { env } from '../../src/config/env.js';
import { hashPassword } from '../../src/services/passwords.js';
import { assertDemoDataAllowed } from '../demoGuard.js';
import { createDemoData } from './demoData.js';

/** The password of every demo account. It is public, so it must never leave this computer. */
export const DEMO_PASSWORD = 'underdemo';

/**
 * Inserts all rows with one query. The rows travel as one JSON parameter, and PostgreSQL
 * converts every field to the type of its column. All rows must have the same fields.
 *
 * Table and column names cannot be parameters in SQL, so they are put into the text.
 * It is safe only because they come from this folder and never from a user.
 */
async function insertRows(client, table, rows) {
  const columns = Object.keys(rows[0]).join(', ');

  // OVERRIDING SYSTEM VALUE allows our own ids in GENERATED ALWAYS columns
  await client.query(
    `INSERT INTO ${table} (${columns}) OVERRIDING SYSTEM VALUE
     SELECT ${columns} FROM jsonb_populate_recordset(NULL::${table}, $1)`,
    [JSON.stringify(rows)],
  );
}

/** After inserting our own ids the counter still stands at 1. Moves it to the last id. */
async function moveIdCounter(client, table) {
  await client.query(
    `SELECT setval(pg_get_serial_sequence($1, 'id'), (SELECT max(id) FROM ${table}))`,
    [table],
  );
}

async function addPasswordHash(user) {
  return { ...user, password_hash: await hashPassword(DEMO_PASSWORD) };
}

/**
 * Fills empty tables. users must already have password_hash. The caller decides where the
 * tables are and whether demo data is allowed there.
 */
export async function insertDemoData(client, data) {
  // Parents first: a campaign cannot reference a user that does not exist yet
  await insertRows(client, 'users', data.users);
  await client.query('INSERT INTO notification_settings (user_id) SELECT id FROM users');
  await client.query('INSERT INTO user_preferences (user_id) SELECT id FROM users');
  await insertRows(client, 'traffic_sources', data.trafficSources);

  // The integration itself was created by a migration, here it only becomes connected
  const lastSync = data.syncLogs.at(-1);
  const { rows } = await client.query(
    `UPDATE integrations
     SET is_enabled = true, connection_status = 'connected', last_checked_at = $1,
         updated_at = $1
     WHERE provider = 'mock'
     RETURNING id`,
    [lastSync.finished_at],
  );
  const integrationId = rows[0].id;

  await insertRows(
    client,
    'campaigns',
    data.campaigns.map((campaign) => ({
      ...campaign,
      integration_id: campaign.external_id ? integrationId : null,
    })),
  );
  await insertRows(client, 'campaign_statistics', data.statistics);
  await insertRows(client, 'campaign_notes', data.notes);
  await insertRows(
    client,
    'synchronization_logs',
    data.syncLogs.map((log) => ({ ...log, integration_id: integrationId })),
  );
  await insertRows(client, 'notifications', data.notifications);
  await insertRows(client, 'activity_logs', data.activityLogs);

  for (const table of ['users', 'traffic_sources', 'campaigns']) {
    await moveIdCounter(client, table);
  }
}

/** Fills an empty local database. Returns the number of rows in each group. */
export async function seedDatabase(now = new Date()) {
  assertDemoDataAllowed(env);

  const data = createDemoData(now);
  const users = await Promise.all(data.users.map(addPasswordHash));

  await withTransaction(async (client) => {
    const existing = await client.query(
      'SELECT EXISTS (SELECT FROM users) AS "hasUsers"',
    );
    if (existing.rows[0].hasUsers) {
      throw new Error(
        'The database already has users. To delete everything and start again, ' +
          'run: npm run db:reset',
      );
    }

    await insertDemoData(client, { ...data, users });
  });

  return Object.fromEntries(
    Object.entries(data).map(([name, rows]) => [name, rows.length]),
  );
}

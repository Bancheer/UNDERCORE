import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { resetDatabase } from '../../database/reset.js';
import { closeDatabase, pool, withTransaction } from '../../src/config/database.js';

// Codes from the PostgreSQL documentation, appendix A
const UNIQUE_VIOLATION = '23505';
const CHECK_VIOLATION = '23514';
// PostgreSQL 18 has an own code for ON DELETE RESTRICT, older versions use the common one
const DELETE_RESTRICTED = expect.stringMatching(/^(23001|23503)$/);
const PASSWORD_HASH = `$2b$10$${'x'.repeat(53)}`;

const ids = {};

async function insertUser(email) {
  const { rows } = await pool.query(
    `INSERT INTO users (email, password_hash, full_name, role)
     VALUES ($1, $2, 'Test User', 'media_buyer') RETURNING id`,
    [email, PASSWORD_HASH],
  );
  return rows[0].id;
}

function insertCampaign(fields = {}) {
  const row = { status: 'active', budget: '100.00', archivedAt: null, ...fields };
  return pool.query(
    `INSERT INTO campaigns
       (name, status, traffic_source_id, assigned_user_id, country_code, vertical,
        daily_budget, archived_at)
     VALUES ('Test', $1, $2, $3, 'US', 'Travel', $4, $5)
     RETURNING id`,
    [row.status, ids.source, ids.user, row.budget, row.archivedAt],
  );
}

function importStatistics(spend, dataSource = 'mock') {
  return pool.query(
    `INSERT INTO campaign_statistics (campaign_id, date, spend, data_source)
     VALUES ($1, '2026-01-15', $2, $3)
     ON CONFLICT (campaign_id, date) DO UPDATE
     SET spend = EXCLUDED.spend, data_source = EXCLUDED.data_source, updated_at = now()
     WHERE campaign_statistics.data_source <> 'manual'`,
    [ids.campaign, spend, dataSource],
  );
}

async function readStatistics() {
  const { rows } = await pool.query(
    'SELECT date, clicks, spend, data_source FROM campaign_statistics',
  );
  return rows;
}

beforeAll(async () => {
  await resetDatabase();
  ids.user = await insertUser('buyer@example.com');
  const source = await pool.query(
    `INSERT INTO traffic_sources (name) VALUES ('Test Ads') RETURNING id`,
  );
  ids.source = source.rows[0].id;
  ids.campaign = (await insertCampaign()).rows[0].id;
});

beforeEach(() => pool.query('DELETE FROM campaign_statistics'));
afterAll(closeDatabase);

describe('constraints', () => {
  it('treats emails in different case as the same address', async () => {
    await expect(insertUser('Buyer@Example.com')).rejects.toMatchObject({
      code: UNIQUE_VIOLATION,
    });
  });

  it('refuses a password that is not a bcrypt hash', async () => {
    await expect(
      pool.query(
        `INSERT INTO users (email, password_hash, full_name, role)
         VALUES ('new@example.com', 'qwerty', 'New', 'admin')`,
      ),
    ).rejects.toMatchObject({ code: CHECK_VIOLATION });
  });

  it.each([
    ['an unknown status', { status: 'deleted' }],
    ['a zero budget', { budget: '0' }],
    ['an archived campaign without a date', { status: 'archived' }],
    ['an active campaign with an archive date', { archivedAt: new Date() }],
  ])('refuses %s', async (_, fields) => {
    await expect(insertCampaign(fields)).rejects.toMatchObject({ code: CHECK_VIOLATION });
  });

  it('does not delete a user who has campaigns', async () => {
    await expect(
      pool.query('DELETE FROM users WHERE id = $1', [ids.user]),
    ).rejects.toMatchObject({ code: DELETE_RESTRICTED });
  });

  it('allows only one running synchronization per integration', async () => {
    const start = () =>
      pool.query(
        `INSERT INTO synchronization_logs (integration_id, trigger_type)
         SELECT id, 'schedule' FROM integrations WHERE provider = 'mock' RETURNING id`,
      );
    const { rows } = await start();
    await expect(start()).rejects.toMatchObject({ code: UNIQUE_VIOLATION });

    await pool.query(
      `UPDATE synchronization_logs SET status = 'success', finished_at = now()
       WHERE id = $1`,
      [rows[0].id],
    );
    await expect(start()).resolves.toBeDefined();
  });

  it('stores the same notification only once', async () => {
    const notify = () =>
      pool.query(
        `INSERT INTO notifications (user_id, type, title, message, dedupe_key)
         VALUES ($1, 'low_roi', 'Low ROI', 'Test', 'low_roi:1:2026-01-15')
         ON CONFLICT (user_id, dedupe_key) DO NOTHING`,
        [ids.user],
      );
    expect((await notify()).rowCount).toBe(1);
    expect((await notify()).rowCount).toBe(0);
  });
});

describe('statistics import', () => {
  it('updates the day instead of adding a second row', async () => {
    await importStatistics('100');
    await importStatistics('120.5');

    expect(await readStatistics()).toMatchObject([{ spend: '120.5000' }]);
  });

  it('does not overwrite numbers entered by a person', async () => {
    await importStatistics('100', 'manual');
    await importStatistics('999');

    expect(await readStatistics()).toMatchObject([
      { spend: '100.0000', data_source: 'manual' },
    ]);
  });
});

describe('values in JavaScript', () => {
  it('keeps days and money as text and counters as numbers', async () => {
    await importStatistics('0.1');

    expect(await readStatistics()).toEqual([
      { date: '2026-01-15', clicks: 0, spend: '0.1000', data_source: 'mock' },
    ]);
  });

  it('works in UTC', async () => {
    const { rows } = await pool.query('SHOW timezone');
    expect(rows[0].TimeZone).toBe('UTC');
  });
});

describe('withTransaction', () => {
  it('returns the result and saves the changes', async () => {
    const result = await withTransaction(async (client) => {
      await client.query(`UPDATE campaigns SET name = 'Saved'`);
      return 'done';
    });
    const { rows } = await pool.query('SELECT name FROM campaigns');

    expect(result).toBe('done');
    expect(rows).toEqual([{ name: 'Saved' }]);
  });

  it('cancels all changes when a later step fails', async () => {
    const work = withTransaction(async (client) => {
      await client.query(`UPDATE campaigns SET name = 'Lost'`);
      throw new Error('second step failed');
    });
    await expect(work).rejects.toThrow('second step failed');

    const { rows } = await pool.query('SELECT name FROM campaigns');
    expect(rows).toEqual([{ name: 'Saved' }]);
  });
});

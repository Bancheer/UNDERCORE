import { readdir, readFile } from 'node:fs/promises';
import bcrypt from 'bcrypt';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { resetDatabase } from '../../database/reset.js';
import { createDemoData } from '../../database/seeds/demoData.js';
import { DEMO_PASSWORD, seedDatabase } from '../../database/seeds/seed.js';
import { closeDatabase, pool } from '../../src/config/database.js';

const NOW = new Date();
const QUERIES_URL = new URL('../../database/queries/', import.meta.url);

beforeAll(async () => {
  await resetDatabase();
  await seedDatabase(NOW);
});
afterAll(closeDatabase);

describe('seedDatabase', () => {
  it('saves exactly the generated money', async () => {
    // Whole cents, because adding decimals in JavaScript is not exact
    const expectedCents = createDemoData(NOW).statistics.reduce(
      (sum, row) => sum + Math.round(Number(row.spend) * 100),
      0,
    );
    const { rows } = await pool.query(
      'SELECT (SUM(spend) * 100)::bigint AS cents FROM campaign_statistics',
    );
    expect(rows[0].cents).toBe(expectedCents);
  });

  it('stores only a hash of the demo password', async () => {
    const { rows } = await pool.query(
      `SELECT password_hash FROM users WHERE email = 'demo@undercore.example'`,
    );
    expect(await bcrypt.compare(DEMO_PASSWORD, rows[0].password_hash)).toBe(true);
  });

  it('gives every user a row of settings and preferences', async () => {
    const { rows } = await pool.query(`
      SELECT COUNT(*) AS users, COUNT(n.user_id) AS settings, COUNT(p.user_id) AS preferences
      FROM users u
      LEFT JOIN notification_settings n ON n.user_id = u.id
      LEFT JOIN user_preferences p ON p.user_id = u.id
    `);
    expect(rows[0]).toEqual({ users: 6, settings: 6, preferences: 6 });
  });

  it('continues ids after the last demo row', async () => {
    const { rows } = await pool.query(
      `INSERT INTO traffic_sources (name) VALUES ('New source') RETURNING id`,
    );
    expect(rows[0].id).toBe(7);
  });

  it('refuses a database that already has users', async () => {
    await expect(seedDatabase(NOW)).rejects.toThrow('already has users');
  });
});

describe('example queries', async () => {
  const fileNames = await readdir(QUERIES_URL);

  it.each(fileNames)('%s returns rows', async (fileName) => {
    const sql = await readFile(new URL(fileName, QUERIES_URL), 'utf8');
    const results = [await pool.query(sql)].flat();

    expect(results.some((result) => result.rows?.length > 0)).toBe(true);
  });

  it('leaves the data unchanged', async () => {
    const { rows } = await pool.query(`
      SELECT
        (SELECT status FROM campaigns WHERE id = 433) AS status,
        (SELECT COUNT(*) FROM campaign_statistics WHERE updated_at > created_at) AS edited
    `);
    expect(rows[0]).toEqual({ status: 'active', edited: 0 });
  });
});

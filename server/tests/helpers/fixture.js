import request from 'supertest';
import { resetDatabase } from '../../database/reset.js';
import { createApp } from '../../src/app.js';
import { pool } from '../../src/config/database.js';
import { addDays, getToday } from '../../src/utils/dates.js';
import { SESSION_COOKIE } from '../../src/utils/sessionCookie.js';
import { createSessionToken } from '../../src/utils/sessionToken.js';

/** Correct in form, but fits no password. Tests that need a real one set it themselves. */
const PASSWORD_HASH = `$2b$10$${'x'.repeat(53)}`;

const app = createApp();

/** Fixed ids make the tests readable: BUYER instead of ids.users[1]. */
export const ADMIN = 1;
export const BUYER = 2;
export const OTHER_BUYER = 3;
export const INACTIVE_BUYER = 4;
export const FACEBOOK = 1;
export const GOOGLE = 2;
export const ARCHIVED_SOURCE = 3;

export const today = getToday();
export const daysAgo = (days) => addDays(today, -days);

/**
 * Sends requests as this user. The token is created directly: a real login in every test
 * would be slow because of bcrypt, and auth.test.js checks it anyway.
 */
export function signInAs(id) {
  const token = createSessionToken({ id, tokenVersion: 1 });
  return request.agent(app).set('Cookie', `${SESSION_COOKIE}=${token}`);
}

/** Empty tables, four users with default settings and three sources. */
export async function createFixture() {
  await resetDatabase();
  await pool.query(
    `INSERT INTO users (email, password_hash, full_name, role, is_active) VALUES
       ('admin@example.com', $1, 'Ada Admin', 'admin', true),
       ('buyer@example.com', $1, 'Ben Buyer', 'media_buyer', true),
       ('other@example.com', $1, 'Olga Other', 'media_buyer', true),
       ('gone@example.com', $1, 'Gil Gone', 'media_buyer', false)`,
    [PASSWORD_HASH],
  );
  await pool.query('INSERT INTO notification_settings (user_id) SELECT id FROM users');
  await pool.query('INSERT INTO user_preferences (user_id) SELECT id FROM users');
  await pool.query(
    `INSERT INTO traffic_sources (name, archived_at)
     VALUES ('Facebook Ads', NULL), ('Google Ads', NULL), ('Old Ads', now())`,
  );
}

export async function insertCampaign(fields = {}) {
  const row = {
    name: 'Test campaign',
    status: 'active',
    source: FACEBOOK,
    buyer: BUYER,
    country: 'US',
    vertical: 'Travel',
    budget: '100.00',
    ...fields,
  };
  const { rows } = await pool.query(
    `INSERT INTO campaigns
       (name, status, traffic_source_id, assigned_user_id, country_code, vertical,
        daily_budget, archived_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, CASE WHEN $2 = 'archived' THEN now() END)
     RETURNING id`,
    [row.name, row.status, row.source, row.buyer, row.country, row.vertical, row.budget],
  );
  return rows[0].id;
}

/** numbers: [impressions, clicks, conversions, spend, revenue] */
export async function insertStatistics(campaignId, date, numbers, dataSource = 'mock') {
  const { rows } = await pool.query(
    `INSERT INTO campaign_statistics
       (campaign_id, date, impressions, clicks, conversions, spend, revenue, data_source)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING id`,
    [campaignId, date, ...numbers, dataSource],
  );
  return rows[0].id;
}

/** Everything in the activity log, oldest first. */
export async function readActivity() {
  const { rows } = await pool.query(
    `SELECT user_id, action, entity_id, entity_name, details FROM activity_logs ORDER BY id`,
  );
  return rows;
}

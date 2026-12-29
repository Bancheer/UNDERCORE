import { pool } from '../config/database.js';
import { requireOwnerId } from './campaignFilters.js';
import { METRICS_SQL, TOTALS_SQL } from './metricsSql.js';

/** Names in the API and the matching columns. */
const COLUMNS = {
  fullName: 'full_name',
  email: 'email',
  role: 'role',
  isActive: 'is_active',
  passwordHash: 'password_hash',
};

/** Safe to send to the client. The password hash is missing here on purpose. */
const PUBLIC_FIELDS = `
  id,
  full_name     AS "fullName",
  email,
  role,
  is_active     AS "isActive",
  last_login_at AS "lastLoginAt",
  created_at    AS "createdAt"`;

/**
 * Checks a media buyer before a campaign is assigned to them. FOR SHARE keeps the row
 * unchanged until the transaction ends: nobody can deactivate the user in between.
 */
export async function findUserById(client, id) {
  const { rows } = await client.query(
    `SELECT id, full_name AS "fullName", role, is_active AS "isActive"
     FROM users WHERE id = $1 FOR SHARE`,
    [id],
  );
  return rows[0];
}

/** Runs on every request, see middleware/requireAuth.js. */
export async function findSessionUser(id) {
  const { rows } = await pool.query(
    `SELECT ${PUBLIC_FIELDS}, token_version AS "tokenVersion" FROM users WHERE id = $1`,
    [id],
  );
  return rows[0];
}

/** For login only. lower(email) uses the unique index users_email_key. */
export async function findCredentials(email) {
  const { rows } = await pool.query(
    `SELECT id, is_active AS "isActive", password_hash AS "passwordHash"
     FROM users
     WHERE lower(email) = lower($1)`,
    [email],
  );
  return rows[0];
}

/** The person whose eyes a visitor of the demo gets. Used only inside runInDemo(). */
export async function findDemoUser(role) {
  const { rows } = await pool.query(
    `SELECT ${PUBLIC_FIELDS}, token_version AS "tokenVersion"
     FROM users WHERE role = $1 AND is_active ORDER BY id LIMIT 1`,
    [role],
  );
  return rows[0];
}

/** Returns nothing if the user was deactivated while the password was being checked. */
export async function recordLogin(id, passwordHash) {
  const { rows } = await pool.query(
    `UPDATE users
     SET last_login_at = now()
     WHERE id = $1 AND is_active AND password_hash = $2
     RETURNING id, full_name AS "fullName", email, role, token_version AS "tokenVersion"`,
    [id, passwordHash],
  );
  return rows[0];
}

/** All users with the totals of their campaigns for the period. */
export async function listUsers({ from, to }) {
  const { rows } = await pool.query(
    `SELECT
       u.*,
       COALESCE(counts.campaigns, 0) AS campaigns,
       COALESCE(counts.active_campaigns, 0) AS "activeCampaigns",
       ${METRICS_SQL}
     FROM (SELECT ${PUBLIC_FIELDS} FROM users) u
     LEFT JOIN (
       SELECT
         assigned_user_id,
         COUNT(*) AS campaigns,
         COUNT(*) FILTER (WHERE status = 'active') AS active_campaigns
       FROM campaigns
       GROUP BY assigned_user_id
     ) counts ON counts.assigned_user_id = u.id
     LEFT JOIN (
       SELECT c.assigned_user_id, ${TOTALS_SQL}
       FROM campaign_statistics s
       JOIN campaigns c ON c.id = s.campaign_id
       WHERE s.date BETWEEN $1 AND $2
       GROUP BY c.assigned_user_id
     ) t ON t.assigned_user_id = u.id
     ORDER BY lower(u."fullName"), u.id`,
    [from, to],
  );
  return rows;
}

/** Media buyers for the filters and forms. A media buyer gets only themselves. */
export async function listBuyerNames({ ownerId }) {
  const { rows } = await pool.query(
    `SELECT id, full_name AS name, is_active AS "isActive"
     FROM users
     WHERE role = 'media_buyer' AND ($1::bigint IS NULL OR id = $1)
     ORDER BY lower(full_name), id`,
    [requireOwnerId({ ownerId })],
  );
  return rows;
}

export async function findUser(id) {
  const { rows } = await pool.query(`SELECT ${PUBLIC_FIELDS} FROM users WHERE id = $1`, [
    id,
  ]);
  return rows[0];
}

/** Reads users and locks them until the transaction ends, see lockCampaigns(). */
export async function lockUsers(client, ids) {
  const { rows } = await client.query(
    `SELECT ${PUBLIC_FIELDS}, password_hash AS "passwordHash"
     FROM users WHERE id = ANY($1) ORDER BY id FOR UPDATE`,
    [ids],
  );
  return rows;
}

/** Returns nothing if the email is already taken. */
export async function insertUser(client, { fullName, email, role, passwordHash }) {
  const { rows } = await client.query(
    `INSERT INTO users (full_name, email, role, password_hash)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT DO NOTHING
     RETURNING ${PUBLIC_FIELDS}`,
    [fullName, email, role, passwordHash],
  );
  const user = rows[0];

  if (user) {
    // Every user has exactly one row of settings, filled with default values
    await client.query('INSERT INTO notification_settings (user_id) VALUES ($1)', [
      user.id,
    ]);
    await client.query('INSERT INTO user_preferences (user_id) VALUES ($1)', [user.id]);
  }
  return user;
}

export async function isEmailTaken(client, email, exceptId) {
  const { rows } = await client.query(
    `SELECT EXISTS (
       SELECT FROM users WHERE lower(email) = lower($1) AND id <> $2
     ) AS "isTaken"`,
    [email, exceptId],
  );
  return rows[0].isTaken;
}

/**
 * Changes only the given fields. endSessions increases token_version, and every token
 * that was created earlier stops working.
 */
export async function updateUser(client, id, changes, { endSessions = false } = {}) {
  const fields = Object.keys(changes);
  const assignments = fields.map((field, index) => `${COLUMNS[field]} = $${index + 3}`);

  const { rows } = await client.query(
    `UPDATE users
     SET ${[...assignments, 'updated_at = now()'].join(', ')},
         token_version = token_version + $2
     WHERE id = $1
     RETURNING ${PUBLIC_FIELDS}, token_version AS "tokenVersion"`,
    [id, endSessions ? 1 : 0, ...fields.map((field) => changes[field])],
  );
  return rows[0];
}

export async function hasCampaigns(client, userId) {
  const { rows } = await client.query(
    'SELECT EXISTS (SELECT FROM campaigns WHERE assigned_user_id = $1) AS "hasCampaigns"',
    [userId],
  );
  return rows[0].hasCampaigns;
}

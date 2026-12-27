import { pool } from '../config/database.js';

/**
 * Notifications always belong to one person, so every query here has user_id in its
 * condition. Nobody can read or mark a notification of somebody else.
 */
export async function listNotifications({ userId, state, type, limit, offset }) {
  const [page, count] = await Promise.all([
    pool.query(
      `SELECT
         id,
         type,
         title,
         message,
         value,
         campaign_id         AS "campaignId",
         read_at IS NOT NULL AS "isRead",
         created_at          AS "createdAt"
       FROM notifications
       WHERE user_id = $1
         AND ($2::text IS NULL OR type = $2)
         AND ($3::boolean IS FALSE OR read_at IS NULL)
       ORDER BY created_at DESC, id DESC
       LIMIT $4 OFFSET $5`,
      [userId, type ?? null, state === 'unread', limit, offset],
    ),
    // "unread" is the number near the bell, so it does not depend on the filters
    pool.query(
      `SELECT
         COUNT(*) FILTER (
           WHERE ($2::text IS NULL OR type = $2)
             AND ($3::boolean IS FALSE OR read_at IS NULL)
         ) AS total,
         COUNT(*) FILTER (WHERE read_at IS NULL) AS unread
       FROM notifications
       WHERE user_id = $1`,
      [userId, type ?? null, state === 'unread'],
    ),
  ]);
  return { rows: page.rows, ...count.rows[0] };
}

/** COALESCE keeps the first time of reading. Returns false for an unknown id. */
export async function markRead(userId, id) {
  const { rowCount } = await pool.query(
    `UPDATE notifications SET read_at = COALESCE(read_at, now())
     WHERE user_id = $1 AND id = $2`,
    [userId, id],
  );
  return rowCount > 0;
}

export async function markAllRead(userId) {
  const { rowCount } = await pool.query(
    'UPDATE notifications SET read_at = now() WHERE user_id = $1 AND read_at IS NULL',
    [userId],
  );
  return rowCount;
}

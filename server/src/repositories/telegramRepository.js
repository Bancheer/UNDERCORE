import { pool } from '../config/database.js';

/**
 * Puts messages into the queue. Skips events that are already there and topics that had a
 * message during the cooldown. Returns how many were added.
 */
export async function enqueueMessages(client, messages, cooldownMinutes) {
  const { rowCount } = await client.query(
    `INSERT INTO telegram_messages (dedupe_key, topic, body)
     -- Two days of one campaign may come together, and only the newest is interesting
     SELECT DISTINCT ON (topic) "dedupeKey", topic, body
     FROM jsonb_to_recordset($1) AS item ("dedupeKey" text, topic text, body text)
     WHERE NOT EXISTS (
       SELECT FROM telegram_messages m
       WHERE m.topic = item.topic
         AND m.created_at > now() - make_interval(mins => $2)
     )
     ORDER BY topic, "dedupeKey" DESC
     ON CONFLICT (dedupe_key) DO NOTHING`,
    [JSON.stringify(messages), cooldownMinutes],
  );
  return rowCount;
}

/**
 * Takes messages for sending and moves their next attempt two minutes ahead. Until then
 * nobody else takes them, and if this server crashes, they return to the queue by
 * themselves. SKIP LOCKED: another copy of the server takes other rows and does not wait.
 */
export async function claimMessages(limit) {
  const { rows } = await pool.query(
    `UPDATE telegram_messages
     SET attempts = attempts + 1, next_attempt_at = now() + interval '2 minutes'
     WHERE id IN (
       SELECT id FROM telegram_messages
       WHERE status = 'pending' AND next_attempt_at <= now()
       ORDER BY id
       LIMIT $1
       FOR UPDATE SKIP LOCKED
     )
     RETURNING id, body, attempts`,
    [limit],
  );
  return rows.toSorted((a, b) => a.id - b.id);
}

export async function markSent(id) {
  await pool.query(
    `UPDATE telegram_messages SET status = 'sent', sent_at = now() WHERE id = $1`,
    [id],
  );
}

export async function markFailed(id) {
  await pool.query(`UPDATE telegram_messages SET status = 'failed' WHERE id = $1`, [id]);
}

export async function postponeMessage(id, seconds) {
  await pool.query(
    `UPDATE telegram_messages
     SET next_attempt_at = now() + make_interval(secs => $2)
     WHERE id = $1`,
    [id, seconds],
  );
}

/** An alert from two days ago is not news. Such messages are dropped, not sent late. */
export async function dropOldMessages() {
  await pool.query(
    `UPDATE telegram_messages SET status = 'failed'
     WHERE status = 'pending' AND created_at < now() - interval '1 day'`,
  );
}

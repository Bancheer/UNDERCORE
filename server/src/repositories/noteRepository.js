import { pool } from '../config/database.js';

const NOTE_COLUMNS = `
  n.id,
  n.body,
  json_build_object('id', u.id, 'name', u.full_name) AS author,
  n.created_at AS "createdAt"`;

export async function listNotes(campaignId) {
  const { rows } = await pool.query(
    `SELECT ${NOTE_COLUMNS}
     FROM campaign_notes n
     JOIN users u ON u.id = n.author_id
     WHERE n.campaign_id = $1
     ORDER BY n.created_at DESC, n.id DESC`,
    [campaignId],
  );
  return rows;
}

/** WITH gives the inserted row a name, so the same query can add the author's name. */
export async function insertNote(client, { campaignId, authorId, body }) {
  const { rows } = await client.query(
    `WITH n AS (
       INSERT INTO campaign_notes (campaign_id, author_id, body)
       VALUES ($1, $2, $3)
       RETURNING *
     )
     SELECT ${NOTE_COLUMNS} FROM n JOIN users u ON u.id = n.author_id`,
    [campaignId, authorId, body],
  );
  return rows[0];
}

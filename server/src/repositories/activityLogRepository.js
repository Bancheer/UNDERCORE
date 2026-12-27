import { pool } from '../config/database.js';
import { requireOwnerId } from './campaignFilters.js';

/**
 * Writes who did what. It takes the client of the transaction, so the change and the
 * record about it are saved together or not at all.
 * items: [{ id, name }], one record is written for each of them.
 */
export async function insertActivity(
  client,
  { userId, action, entityType, items, details },
) {
  await client.query(
    `INSERT INTO activity_logs (user_id, action, entity_type, entity_id, entity_name, details)
     SELECT $1, $2, $3, item.id, item.name, $4
     FROM jsonb_to_recordset($5) AS item (id bigint, name text)`,
    [userId, action, entityType, JSON.stringify(details ?? {}), JSON.stringify(items)],
  );
}

export function insertCampaignActivity(client, activity) {
  return insertActivity(client, { ...activity, entityType: 'campaign' });
}

/** user: the account that was changed, not the person who changed it. */
export function insertUserActivity(client, { user, ...activity }) {
  return insertActivity(client, {
    ...activity,
    entityType: 'user',
    items: [{ id: user.id, name: user.fullName }],
  });
}

export function insertSourceActivity(client, { source, ...activity }) {
  return insertActivity(client, { ...activity, entityType: 'source', items: [source] });
}

/**
 * One page of the log, newest first. ownerId leaves only records about campaigns of this
 * user: accounts, sources and settings are a matter of administrators.
 */
export async function listActivity(filters) {
  const { search, userId, entityType, entityId, from, to, limit, offset } = filters;
  const where = `
    WHERE ($1::bigint IS NULL OR (a.entity_type = 'campaign' AND a.entity_id IN
             (SELECT id FROM campaigns WHERE assigned_user_id = $1)))
      AND ($2::bigint IS NULL OR a.user_id = $2)
      AND ($3::text IS NULL OR a.entity_type = $3)
      AND ($4::bigint IS NULL OR a.entity_id = $4)
      AND ($5::text IS NULL OR strpos(lower(a.entity_name), lower($5)) > 0)
      AND ($6::date IS NULL OR a.created_at >= $6::date::timestamp AT TIME ZONE 'UTC')
      -- Up to the start of the next day, so the last day is included as a whole
      AND ($7::date IS NULL
           OR a.created_at < ($7::date + 1)::timestamp AT TIME ZONE 'UTC')`;
  const params = [
    requireOwnerId(filters),
    userId ?? null,
    entityType ?? null,
    entityId ?? null,
    search ?? null,
    from ?? null,
    to ?? null,
  ];

  const [page, count] = await Promise.all([
    pool.query(
      `SELECT
         a.id,
         a.action,
         a.entity_type AS "entityType",
         a.entity_id   AS "entityId",
         a.entity_name AS "entityName",
         a.details,
         a.created_at  AS "createdAt",
         CASE WHEN u.id IS NOT NULL
              THEN json_build_object('id', u.id, 'name', u.full_name) END AS "user"
       FROM activity_logs a
       LEFT JOIN users u ON u.id = a.user_id
       ${where}
       ORDER BY a.created_at DESC, a.id DESC
       LIMIT $8 OFFSET $9`,
      [...params, limit, offset],
    ),
    pool.query(`SELECT COUNT(*) AS total FROM activity_logs a ${where}`, params),
  ]);
  return { rows: page.rows, total: count.rows[0].total };
}

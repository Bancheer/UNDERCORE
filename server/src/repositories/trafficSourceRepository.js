import { pool } from '../config/database.js';
import { requireOwnerId } from './campaignFilters.js';
import { METRICS_SQL, TOTALS_SQL } from './metricsSql.js';

const SOURCE_FIELDS = 'id, name, archived_at AS "archivedAt"';

export async function findTrafficSourceById(client, id) {
  const { rows } = await client.query(
    `SELECT ${SOURCE_FIELDS} FROM traffic_sources WHERE id = $1`,
    [id],
  );
  return rows[0];
}

/** Reads a source and locks it until the transaction ends, see lockCampaigns(). */
export async function lockTrafficSource(client, id) {
  const { rows } = await client.query(
    `SELECT ${SOURCE_FIELDS} FROM traffic_sources WHERE id = $1 FOR UPDATE`,
    [id],
  );
  return rows[0];
}

/** Returns nothing if the name is already taken. */
export async function insertTrafficSource(client, name) {
  const { rows } = await client.query(
    `INSERT INTO traffic_sources (name) VALUES ($1)
     ON CONFLICT DO NOTHING
     RETURNING ${SOURCE_FIELDS}`,
    [name],
  );
  return rows[0];
}

export async function isSourceNameTaken(client, name, exceptId) {
  const { rows } = await client.query(
    `SELECT EXISTS (
       SELECT FROM traffic_sources WHERE lower(name) = lower($1) AND id <> $2
     ) AS "isTaken"`,
    [name, exceptId],
  );
  return rows[0].isTaken;
}

export async function renameTrafficSource(client, id, name) {
  const { rows } = await client.query(
    `UPDATE traffic_sources SET name = $2, updated_at = now()
     WHERE id = $1
     RETURNING ${SOURCE_FIELDS}`,
    [id, name],
  );
  return rows[0];
}

export async function setSourceArchived(client, id, isArchived) {
  const { rows } = await client.query(
    `UPDATE traffic_sources
     SET archived_at = CASE WHEN $2 THEN now() END, updated_at = now()
     WHERE id = $1
     RETURNING ${SOURCE_FIELDS}`,
    [id, isArchived],
  );
  return rows[0];
}

/** Names for the filters and forms, without statistics. */
export async function listSourceNames() {
  const { rows } = await pool.query(
    `SELECT id, name, archived_at IS NOT NULL AS "isArchived"
     FROM traffic_sources ORDER BY lower(name)`,
  );
  return rows;
}

/**
 * All sources with their totals. LEFT JOIN keeps a source without campaigns.
 * Everyone sees every source, but the numbers include only the campaigns of ownerId.
 */
export async function listTrafficSources({ from, to, ownerId }) {
  const { rows } = await pool.query(
    `SELECT
       ts.id,
       ts.name,
       CASE WHEN ts.archived_at IS NULL THEN 'active' ELSE 'archived' END AS status,
       COALESCE(counts.campaigns, 0) AS campaigns,
       COALESCE(counts.active_campaigns, 0) AS "activeCampaigns",
       ${METRICS_SQL}
     FROM traffic_sources ts
     LEFT JOIN (
       SELECT
         traffic_source_id,
         COUNT(*) AS campaigns,
         COUNT(*) FILTER (WHERE status = 'active') AS active_campaigns
       FROM campaigns
       WHERE $3::bigint IS NULL OR assigned_user_id = $3
       GROUP BY traffic_source_id
     ) counts ON counts.traffic_source_id = ts.id
     LEFT JOIN (
       SELECT c.traffic_source_id, ${TOTALS_SQL}
       FROM campaign_statistics s
       JOIN campaigns c ON c.id = s.campaign_id
       WHERE s.date BETWEEN $1 AND $2
         AND ($3::bigint IS NULL OR c.assigned_user_id = $3)
       GROUP BY c.traffic_source_id
     ) t ON t.traffic_source_id = ts.id
     ORDER BY ts.name`,
    [from, to, requireOwnerId({ ownerId })],
  );
  return rows;
}

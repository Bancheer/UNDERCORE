import { pool } from '../config/database.js';
import { requireOwnerId } from './campaignFilters.js';
import { METRICS_SQL, TOTALS_SQL } from './metricsSql.js';

export async function findTrafficSourceById(client, id) {
  const { rows } = await client.query(
    'SELECT id, archived_at AS "archivedAt" FROM traffic_sources WHERE id = $1',
    [id],
  );
  return rows[0];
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

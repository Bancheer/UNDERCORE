import { pool } from '../config/database.js';
import { requireOwnerId } from './campaignFilters.js';
import { METRICS_SQL } from './metricsSql.js';

/** One daily row is a total of one day, so it is called "t" and uses the same formulas. */
const STATISTICS_COLUMNS = `
  t.id,
  t.campaign_id AS "campaignId",
  t.date,
  t.data_source AS "dataSource",
  ${METRICS_SQL}`;

export async function listStatistics(filters) {
  const { from, to, campaignId, dataSource, limit, offset } = filters;
  // A filter that was not sent is NULL, and its condition is true for every row
  const where = `
    WHERE t.date BETWEEN $1 AND $2
      AND ($3::bigint IS NULL OR t.campaign_id = $3)
      AND ($4::text IS NULL OR t.data_source = $4)
      AND ($5::bigint IS NULL
           OR t.campaign_id IN (SELECT id FROM campaigns WHERE assigned_user_id = $5))`;
  const params = [
    from,
    to,
    campaignId ?? null,
    dataSource ?? null,
    requireOwnerId(filters),
  ];

  const [page, count] = await Promise.all([
    pool.query(
      `SELECT ${STATISTICS_COLUMNS} FROM campaign_statistics t ${where}
       ORDER BY t.date DESC, t.campaign_id
       LIMIT $6 OFFSET $7`,
      [...params, limit, offset],
    ),
    pool.query(`SELECT COUNT(*) AS total FROM campaign_statistics t ${where}`, params),
  ]);
  return { rows: page.rows, total: count.rows[0].total };
}

/** Every day of one campaign, newest first. The period limits the number of rows. */
export async function listCampaignStatistics(campaignId, { from, to }) {
  const { rows } = await pool.query(
    `SELECT ${STATISTICS_COLUMNS}
     FROM campaign_statistics t
     WHERE t.campaign_id = $1 AND t.date BETWEEN $2 AND $3
     ORDER BY t.date DESC`,
    [campaignId, from, to],
  );
  return rows;
}

/**
 * Saves numbers entered by a person. They replace an imported row of the same day, so
 * nothing is counted twice. Returns undefined when the day already has manual data.
 * One query does the check and the write, so two requests cannot get in between.
 */
export async function insertManualStatistics(client, campaignId, input) {
  const { rows } = await client.query(
    `INSERT INTO campaign_statistics AS t
       (campaign_id, date, impressions, clicks, conversions, spend, revenue, data_source)
     VALUES ($1, $2, $3, $4, $5, $6, $7, 'manual')
     ON CONFLICT (campaign_id, date) DO UPDATE
     SET impressions = EXCLUDED.impressions,
         clicks      = EXCLUDED.clicks,
         conversions = EXCLUDED.conversions,
         spend       = EXCLUDED.spend,
         revenue     = EXCLUDED.revenue,
         data_source = EXCLUDED.data_source,
         updated_at  = now()
     WHERE t.data_source <> 'manual'
     RETURNING ${STATISTICS_COLUMNS}`,
    [
      campaignId,
      input.date,
      input.impressions,
      input.clicks,
      input.conversions,
      input.spend,
      input.revenue,
    ],
  );
  return rows[0];
}

/** Reads one row and locks it until the transaction ends. */
export async function lockStatistics(client, id) {
  const { rows } = await client.query(
    `SELECT id, campaign_id AS "campaignId", date, data_source AS "dataSource",
            impressions, clicks, conversions, spend, revenue
     FROM campaign_statistics
     WHERE id = $1
     FOR UPDATE`,
    [id],
  );
  return rows[0];
}

export async function updateStatistics(client, id, values) {
  const { rows } = await client.query(
    `UPDATE campaign_statistics AS t
     SET impressions = $2, clicks = $3, conversions = $4, spend = $5, revenue = $6,
         updated_at = now()
     WHERE t.id = $1
     RETURNING ${STATISTICS_COLUMNS}`,
    [
      id,
      values.impressions,
      values.clicks,
      values.conversions,
      values.spend,
      values.revenue,
    ],
  );
  return rows[0];
}

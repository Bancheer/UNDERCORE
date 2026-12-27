import { pool } from '../config/database.js';
import { METRICS_SQL } from './metricsSql.js';

/**
 * Yesterday and today of every active campaign, one row per person who should know:
 * the media buyer of the campaign and all administrators.
 *
 * isFinished is true when the numbers of yesterday were saved after midnight. Otherwise
 * the last synchronization happened before the end of the day, and a part of the revenue
 * is still missing. A person who types numbers knows them, so those are always complete.
 */
export async function listCampaignDays({ yesterday, today }) {
  const { rows } = await pool.query(
    `SELECT
       c.id   AS "campaignId",
       c.name AS "campaignName",
       t.date,
       ${METRICS_SQL},
       ROUND(t.spend - c.daily_budget, 2) AS "budgetExcess",
       t.date < $2 AND (t.data_source = 'manual' OR t.updated_at >= $2::date)
         AS "isFinished",
       u.id   AS "userId",
       u.role AS "userRole",
       n.negative_profit_enabled AS "negativeProfit",
       n.budget_exceeded_enabled AS "budgetExceeded",
       n.low_roi_enabled         AS "lowRoi",
       n.min_roi_percent::float8 AS "minRoi"
     FROM campaign_statistics t
     JOIN campaigns c ON c.id = t.campaign_id
     JOIN users u ON u.id = c.assigned_user_id OR u.role = 'admin'
     JOIN notification_settings n ON n.user_id = u.id
     WHERE t.date BETWEEN $1 AND $2
       AND c.status = 'active'
       AND u.is_active
     ORDER BY t.date, c.id, u.id`,
    [yesterday, today],
  );
  return rows;
}

/** Active administrators who want to know about synchronizations. */
export async function listSyncRecipients() {
  const { rows } = await pool.query(
    `SELECT u.id FROM users u
     JOIN notification_settings n ON n.user_id = u.id
     WHERE u.role = 'admin' AND u.is_active AND n.sync_result_enabled`,
  );
  return rows.map((row) => row.id);
}

/**
 * Saves notifications and returns only those that are new. A repeated event has the same
 * dedupeKey and is skipped by the database, so the check may run as often as we like.
 */
export async function insertNotifications(client, items) {
  const { rows } = await client.query(
    `INSERT INTO notifications
       (user_id, campaign_id, type, title, message, value, dedupe_key)
     SELECT "userId", "campaignId", type, title, message, value, "dedupeKey"
     FROM jsonb_to_recordset($1) AS item (
       "userId" bigint, "campaignId" bigint, type text, title text, message text,
       value numeric, "dedupeKey" text
     )
     ON CONFLICT (user_id, dedupe_key) DO NOTHING
     RETURNING user_id AS "userId", dedupe_key AS "dedupeKey"`,
    [JSON.stringify(items)],
  );
  return rows;
}

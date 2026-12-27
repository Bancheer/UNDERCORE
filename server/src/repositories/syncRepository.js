import { pool } from '../config/database.js';

/** A run normally ends in seconds. After this time its process has surely stopped. */
const STALE_AFTER = '15 minutes';

/** Closes runs whose server was restarted or crashed. Otherwise they would block new ones. */
export async function closeInterruptedRuns() {
  const { rowCount } = await pool.query(
    `UPDATE synchronization_logs
     SET status = 'failed', finished_at = now(), error_code = 'INTERRUPTED',
         error_message = 'The server stopped before the end'
     WHERE status = 'running' AND started_at < now() - $1::interval`,
    [STALE_AFTER],
  );
  return rowCount;
}

/**
 * Returns the id of the new run, or undefined when another one is still going. The check
 * is a unique index in PostgreSQL, so it also works for several copies of the server.
 */
export async function startRun({ integrationId, trigger, userId }) {
  const { rows } = await pool.query(
    `INSERT INTO synchronization_logs (integration_id, trigger_type, triggered_by_user_id)
     VALUES ($1, $2, $3)
     ON CONFLICT (integration_id) WHERE status = 'running' DO NOTHING
     RETURNING id`,
    [integrationId, trigger, userId ?? null],
  );
  return rows[0]?.id;
}

/** error: undefined after a success. */
export async function finishRun(client, id, { recordsProcessed = 0, error }) {
  await client.query(
    `UPDATE synchronization_logs
     SET status = $2, records_processed = $3, error_code = $4, error_message = $5,
         finished_at = now()
     WHERE id = $1`,
    [
      id,
      error ? 'failed' : 'success',
      recordsProcessed,
      error?.code ?? null,
      error?.message ?? null,
    ],
  );
}

/** The UTC day when the last successful run started, or null. */
export async function findLastSuccessDay(integrationId) {
  const { rows } = await pool.query(
    `SELECT MAX(started_at)::date AS day FROM synchronization_logs
     WHERE integration_id = $1 AND status = 'success'`,
    [integrationId],
  );
  return rows[0].day;
}

/** How the scheduled run before this one ended, or undefined. */
export async function findPreviousScheduledStatus(integrationId, runId) {
  const { rows } = await pool.query(
    `SELECT status FROM synchronization_logs
     WHERE integration_id = $1 AND trigger_type = 'schedule' AND id < $2
       AND status <> 'running'
     ORDER BY id DESC
     LIMIT 1`,
    [integrationId, runId],
  );
  return rows[0]?.status;
}

/** When any provider was synchronized last. Shown to everyone in the top bar. */
export async function findLastSuccess() {
  const { rows } = await pool.query(
    `SELECT MAX(finished_at) AS "lastSuccessAt" FROM synchronization_logs
     WHERE status = 'success'`,
  );
  return rows[0];
}

/**
 * Saves daily rows of a provider. Running it twice gives the same result: a known day is
 * replaced, not added. Two groups of rows stay untouched:
 * - campaigns that nobody linked to this provider, because JOIN does not find them;
 * - days that a person entered by hand.
 * Returns the number of saved rows.
 */
export async function saveProviderStatistics(client, { integrationId, provider, rows }) {
  const { rowCount } = await client.query(
    `INSERT INTO campaign_statistics AS t
       (campaign_id, date, impressions, clicks, conversions, spend, revenue, data_source)
     -- One query cannot update the same row twice, so repeated days are dropped first
     SELECT DISTINCT ON (c.id, r.date)
       c.id, r.date, r.impressions, r.clicks, r.conversions, r.spend, r.revenue, $2
     FROM jsonb_to_recordset($3) AS r (
       "externalId" text, date date, impressions bigint, clicks bigint,
       conversions bigint, spend numeric, revenue numeric
     )
     JOIN campaigns c ON c.integration_id = $1 AND c.external_id = r."externalId"
     WHERE c.status <> 'archived'
     ORDER BY c.id, r.date
     ON CONFLICT (campaign_id, date) DO UPDATE
     SET impressions = EXCLUDED.impressions,
         clicks      = EXCLUDED.clicks,
         conversions = EXCLUDED.conversions,
         spend       = EXCLUDED.spend,
         revenue     = EXCLUDED.revenue,
         data_source = EXCLUDED.data_source,
         updated_at  = now()
     WHERE t.data_source <> 'manual'`,
    [integrationId, provider, JSON.stringify(rows)],
  );
  return rowCount;
}

export async function setConnectionStatus(client, integrationId, status) {
  await client.query(
    `UPDATE integrations
     SET connection_status = $2, last_checked_at = now(), updated_at = now()
     WHERE id = $1`,
    [integrationId, status],
  );
}

/** Our campaigns that are linked to this provider. */
export async function listLinkedCampaigns(integrationId) {
  const { rows } = await pool.query(
    `SELECT id, name, external_id AS "externalId" FROM campaigns
     WHERE integration_id = $1`,
    [integrationId],
  );
  return rows;
}

/** Locks a campaign and returns its link, which is not a part of the campaign API. */
export async function lockCampaignLink(
  client,
  { campaignId, integrationId, externalId },
) {
  const { rows } = await client.query(
    `SELECT id, name, status, external_id AS "externalId" FROM campaigns
     WHERE id = $1 OR (integration_id = $2 AND external_id = $3)
     ORDER BY id
     FOR UPDATE`,
    [campaignId ?? null, integrationId, externalId],
  );
  return rows;
}

/** With empty values removes the link. The statistics stay. */
export async function setCampaignLink(client, id, { integrationId, externalId } = {}) {
  await client.query(
    `UPDATE campaigns SET integration_id = $2, external_id = $3, updated_at = now()
     WHERE id = $1`,
    [id, integrationId ?? null, externalId ?? null],
  );
}

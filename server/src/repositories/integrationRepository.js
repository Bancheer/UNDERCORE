import { pool } from '../config/database.js';

const LOG_COLUMNS = `
  l.id,
  l.trigger_type      AS "trigger",
  l.status,
  l.records_processed AS "recordsProcessed",
  l.error_code        AS "errorCode",
  l.error_message     AS "errorMessage",
  l.started_at        AS "startedAt",
  l.finished_at       AS "finishedAt"`;

const INTEGRATION_COLUMNS = `
  i.id,
  i.provider,
  i.is_enabled            AS "isEnabled",
  i.connection_status     AS "connectionStatus",
  i.sync_interval_minutes AS "syncIntervalMinutes",
  i.config,
  i.last_checked_at       AS "lastCheckedAt"`;

/**
 * Every integration with its last run. LATERAL lets the subquery use the current row of
 * integrations, so it finds the newest log of exactly this one.
 */
export async function listIntegrations() {
  const { rows } = await pool.query(
    `SELECT ${INTEGRATION_COLUMNS}, to_json(last) AS "lastSync"
     FROM integrations i
     LEFT JOIN LATERAL (
       SELECT ${LOG_COLUMNS}
       FROM synchronization_logs l
       WHERE l.integration_id = i.id
       ORDER BY l.started_at DESC, l.id DESC
       LIMIT 1
     ) last ON true
     ORDER BY i.id`,
  );
  return rows;
}

export async function findIntegration(id, client = pool) {
  const { rows } = await client.query(
    `SELECT ${INTEGRATION_COLUMNS} FROM integrations i WHERE i.id = $1`,
    [id],
  );
  return rows[0];
}

export async function findIntegrationByProvider(provider) {
  const { rows } = await pool.query(
    `SELECT ${INTEGRATION_COLUMNS} FROM integrations i WHERE i.provider = $1`,
    [provider],
  );
  return rows[0];
}

/** Turned on, and the last run of any kind started longer ago than the chosen interval. */
export async function listDueIntegrations() {
  const { rows } = await pool.query(
    `SELECT i.id, i.provider FROM integrations i
     WHERE i.is_enabled
       AND NOT EXISTS (
         SELECT FROM synchronization_logs l
         WHERE l.integration_id = i.id
           -- Half a minute less, because the job itself starts a bit later or earlier
           AND l.started_at > now() - make_interval(mins => i.sync_interval_minutes)
                              + interval '30 seconds'
       )
       AND i.sync_interval_minutes IS NOT NULL
     ORDER BY i.id`,
  );
  return rows;
}

export async function lockIntegration(client, id) {
  const { rows } = await client.query(
    `SELECT ${INTEGRATION_COLUMNS} FROM integrations i WHERE i.id = $1 FOR UPDATE`,
    [id],
  );
  return rows[0];
}

export async function updateIntegration(client, id, values) {
  const { rows } = await client.query(
    `UPDATE integrations AS i
     SET is_enabled = $2, sync_interval_minutes = $3, config = $4, updated_at = now()
     WHERE i.id = $1
     RETURNING ${INTEGRATION_COLUMNS}`,
    [id, values.isEnabled, values.syncIntervalMinutes, values.config],
  );
  return rows[0];
}

export async function listSyncLogs(integrationId, { limit, offset }) {
  const [page, count] = await Promise.all([
    pool.query(
      `SELECT ${LOG_COLUMNS}, u.full_name AS "startedBy"
       FROM synchronization_logs l
       LEFT JOIN users u ON u.id = l.triggered_by_user_id
       WHERE l.integration_id = $1
       ORDER BY l.started_at DESC, l.id DESC
       LIMIT $2 OFFSET $3`,
      [integrationId, limit, offset],
    ),
    pool.query(
      'SELECT COUNT(*) AS total FROM synchronization_logs WHERE integration_id = $1',
      [integrationId],
    ),
  ]);
  return { rows: page.rows, total: count.rows[0].total };
}

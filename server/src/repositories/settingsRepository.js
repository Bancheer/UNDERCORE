import { pool } from '../config/database.js';

const ALERT_COLUMNS = {
  negativeProfit: 'negative_profit_enabled',
  budgetExceeded: 'budget_exceeded_enabled',
  lowRoi: 'low_roi_enabled',
  syncResult: 'sync_result_enabled',
  minRoi: 'min_roi_percent',
};

const ALERT_FIELDS = Object.entries(ALERT_COLUMNS)
  // The threshold is a percentage and not money, so a JavaScript number is fine
  .map(([field, column]) =>
    field === 'minRoi' ? `${column}::float8 AS "${field}"` : `${column} AS "${field}"`,
  )
  .join(', ');

export async function getAlertSettings(userId) {
  const { rows } = await pool.query(
    `SELECT ${ALERT_FIELDS} FROM notification_settings WHERE user_id = $1`,
    [userId],
  );
  return rows[0];
}

/** Changes only the given fields. Their names are looked up in ALERT_COLUMNS. */
export async function updateAlertSettings(client, userId, changes) {
  const fields = Object.keys(changes);
  const assignments = fields.map(
    (field, index) => `${ALERT_COLUMNS[field]} = $${index + 2}`,
  );

  const { rows } = await client.query(
    `UPDATE notification_settings
     SET ${assignments.join(', ')}, updated_at = now()
     WHERE user_id = $1
     RETURNING ${ALERT_FIELDS}`,
    [userId, ...fields.map((field) => changes[field])],
  );
  return rows[0];
}

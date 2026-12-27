import { pool } from '../config/database.js';

/** How long history is kept, in days. The reasons are in docs/database/schema.md. */
export const RETENTION_DAYS = {
  synchronizationLogs: 30,
  telegramMessages: 30,
  readNotifications: 90,
  unreadNotifications: 180,
  activityLogs: 365,
};

/** Returns the number of deleted rows in each table. */
export async function deleteOldRecords() {
  const remove = async (sql, ...days) => (await pool.query(sql, days)).rowCount;

  return {
    // The last success of every integration stays: the next run starts from its day
    synchronizationLogs: await remove(
      `DELETE FROM synchronization_logs
       WHERE status <> 'running'
         AND started_at < now() - make_interval(days => $1)
         AND id NOT IN (
           SELECT MAX(id) FROM synchronization_logs
           WHERE status = 'success'
           GROUP BY integration_id
         )`,
      RETENTION_DAYS.synchronizationLogs,
    ),
    telegramMessages: await remove(
      `DELETE FROM telegram_messages
       WHERE created_at < now() - make_interval(days => $1)`,
      RETENTION_DAYS.telegramMessages,
    ),
    notifications: await remove(
      `DELETE FROM notifications
       WHERE (read_at IS NOT NULL AND created_at < now() - make_interval(days => $1))
          OR created_at < now() - make_interval(days => $2)`,
      RETENTION_DAYS.readNotifications,
      RETENTION_DAYS.unreadNotifications,
    ),
    activityLogs: await remove(
      'DELETE FROM activity_logs WHERE created_at < now() - make_interval(days => $1)',
      RETENTION_DAYS.activityLogs,
    ),
  };
}

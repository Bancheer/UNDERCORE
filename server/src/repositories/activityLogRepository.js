/**
 * Writes who did what. It takes the client of the transaction, so the change and the
 * record about it are saved together or not at all.
 */
export async function insertCampaignActivity(client, { userId, action, items, details }) {
  await client.query(
    `INSERT INTO activity_logs (user_id, action, entity_type, entity_id, entity_name, details)
     SELECT $1, $2, 'campaign', item.id, item.name, $3
     FROM jsonb_to_recordset($4) AS item (id bigint, name text)`,
    [userId, action, JSON.stringify(details ?? {}), JSON.stringify(items)],
  );
}

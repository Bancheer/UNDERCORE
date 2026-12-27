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

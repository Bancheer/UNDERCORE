/**
 * ownerId limits a query to the campaigns of one user, null means all campaigns. See
 * services/access.js. A forgotten ownerId must be an error: pg turns undefined into
 * NULL, and a media buyer would silently get the data of everybody.
 */
export function requireOwnerId({ ownerId }) {
  if (ownerId === undefined) {
    throw new Error('ownerId is missing: use getOwnerId(user), null means everyone');
  }
  return ownerId;
}

/**
 * Builds the WHERE part for the filters that were sent.
 *
 * Values never become part of the SQL text. Each value goes to "params", and the text
 * gets only its number, such as $3. So a value cannot change the meaning of a query,
 * which is how SQL injection works. "c" is the campaigns table.
 */
export function buildCampaignConditions(filters, params) {
  const conditions = [];
  const addParam = (value) => `$${params.push(value)}`; // push returns the new length

  if (requireOwnerId(filters) !== null) {
    conditions.push(`c.assigned_user_id = ${addParam(filters.ownerId)}`);
  }
  if (filters.campaignId) {
    conditions.push(`c.id = ${addParam(filters.campaignId)}`);
  }
  if (filters.sourceId) {
    conditions.push(`c.traffic_source_id = ${addParam(filters.sourceId)}`);
  }
  if (filters.userId) {
    conditions.push(`c.assigned_user_id = ${addParam(filters.userId)}`);
  }
  if (filters.country) {
    conditions.push(`c.country_code = ${addParam(filters.country)}`);
  }
  if (filters.vertical) {
    conditions.push(`c.vertical = ${addParam(filters.vertical)}`);
  }
  if (filters.status) {
    conditions.push(`c.status = ${addParam(filters.status)}`);
  }
  if (filters.search) {
    // The interface shows campaign 433 as CMP-00433, and people search for that text too.
    // strpos looks for plain text. In LIKE the characters % and _ would be special.
    conditions.push(
      `strpos(lower(c.name || ' CMP-' || to_char(c.id, 'FM99999900000')),
              lower(${addParam(filters.search)})) > 0`,
    );
  }
  return conditions;
}

/** TRUE keeps the query correct when there are no conditions. */
export function toWhere(conditions) {
  return `WHERE ${['TRUE', ...conditions].join(' AND ')}`;
}

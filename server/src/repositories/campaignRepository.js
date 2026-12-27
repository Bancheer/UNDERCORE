import { pool } from '../config/database.js';
import { buildCampaignConditions, toWhere } from './campaignFilters.js';
import { METRIC, METRICS_SQL, TOTALS_SQL } from './metricsSql.js';

/** ROI from this value and above counts as high performance. */
const HIGH_PERFORMANCE_ROI = 30;

/** Names in the API and the matching columns. */
const COLUMNS = {
  name: 'name',
  status: 'status',
  trafficSourceId: 'traffic_source_id',
  assignedUserId: 'assigned_user_id',
  countryCode: 'country_code',
  vertical: 'vertical',
  dailyBudget: 'daily_budget',
};

/** The stored campaign: names and statistics are not joined. */
const STORED_FIELDS = [
  'id',
  ...Object.entries(COLUMNS).map(([field, column]) => `${column} AS "${field}"`),
].join(', ');

/**
 * What the list can be sorted by. A column name cannot be a parameter such as $1, so it
 * becomes part of the SQL text. It is safe because the client only chooses a key, and the
 * text comes from this object.
 */
const SORT_SQL = {
  ...METRIC,
  id: 'c.id',
  name: 'lower(c.name)',
  status: 'c.status',
  trafficSource: 'lower(ts.name)',
  assignedUser: 'lower(u.full_name)',
  countryCode: 'c.country_code',
  vertical: 'c.vertical',
  dailyBudget: 'c.daily_budget',
  createdAt: 'c.created_at',
};
export const CAMPAIGN_SORT_KEYS = Object.keys(SORT_SQL);

const CAMPAIGN_COLUMNS = `
  c.id,
  c.name,
  c.status,
  json_build_object('id', ts.id, 'name', ts.name)     AS "trafficSource",
  json_build_object('id', u.id, 'name', u.full_name) AS "assignedUser",
  c.country_code AS "countryCode",
  c.vertical,
  c.daily_budget AS "dailyBudget",
  c.created_at   AS "createdAt",
  ${METRICS_SQL}`;

/** $1 and $2 are always the period. Statistics are added up first, so rows do not multiply. */
const CAMPAIGNS_WITH_TOTALS = `
  FROM campaigns c
  JOIN traffic_sources ts ON ts.id = c.traffic_source_id
  JOIN users u ON u.id = c.assigned_user_id
  LEFT JOIN (
    SELECT s.campaign_id, ${TOTALS_SQL}
    FROM campaign_statistics s
    WHERE s.date BETWEEN $1 AND $2
    GROUP BY s.campaign_id
  ) t ON t.campaign_id = c.id`;

function buildListConditions(filters, params) {
  const conditions = buildCampaignConditions(filters, params);

  if (filters.performance === 'high') {
    conditions.push(`${METRIC.roi} >= ${HIGH_PERFORMANCE_ROI}`);
  }
  if (filters.performance === 'low') {
    conditions.push(`${METRIC.roi} < 0`);
  }
  if (filters.hasStatistics) {
    conditions.push('t.campaign_id IS NOT NULL');
  }
  return conditions;
}

/**
 * Number of matching campaigns in every status, for the tabs above the table.
 * The status filter itself is ignored: other tabs must keep their numbers.
 */
export async function countCampaignsByStatus(filters) {
  const params = [filters.from, filters.to];
  const conditions = buildListConditions(filters, params);

  const { rows } = await pool.query(
    `SELECT c.status, COUNT(*) AS count
     ${CAMPAIGNS_WITH_TOTALS}
     ${toWhere(conditions)}
     GROUP BY c.status`,
    params,
  );
  return Object.fromEntries(rows.map((row) => [row.status, row.count]));
}

/** One page of campaigns with their statistics for the period. */
export async function listCampaigns({ sort, order, limit, offset = 0, ...filters }) {
  const params = [filters.from, filters.to];
  const conditions = buildListConditions(filters, params);

  if (filters.status) {
    conditions.push(`c.status = $${params.push(filters.status)}`);
  }
  const direction = order === 'asc' ? 'ASC' : 'DESC';

  const { rows } = await pool.query(
    `SELECT ${CAMPAIGN_COLUMNS}
     ${CAMPAIGNS_WITH_TOTALS}
     ${toWhere(conditions)}
     ORDER BY ${SORT_SQL[sort]} ${direction} NULLS LAST, c.id
     LIMIT $${params.push(limit)} OFFSET $${params.push(offset)}`,
    params,
  );
  return rows;
}

export async function findCampaign(id, { from, to }) {
  const { rows } = await pool.query(
    `SELECT ${CAMPAIGN_COLUMNS} ${CAMPAIGNS_WITH_TOTALS} WHERE c.id = $3`,
    [from, to, id],
  );
  return rows[0];
}

/** Only the row itself, to check that a campaign exists or to write its name to the log. */
export async function findStoredCampaign(id, client = pool) {
  const { rows } = await client.query(
    `SELECT ${STORED_FIELDS} FROM campaigns WHERE id = $1`,
    [id],
  );
  return rows[0];
}

/**
 * Reads campaigns and locks them until the transaction ends. A second request that
 * wants to change the same campaign waits and then sees the new values.
 * Locking in the order of ids prevents two requests from waiting for each other.
 */
export async function lockCampaigns(client, ids) {
  const { rows } = await client.query(
    `SELECT ${STORED_FIELDS} FROM campaigns WHERE id = ANY($1) ORDER BY id FOR UPDATE`,
    [ids],
  );
  return rows;
}

export async function insertCampaign(client, campaign) {
  const fields = Object.keys(COLUMNS);
  const { rows } = await client.query(
    `INSERT INTO campaigns (${fields.map((field) => COLUMNS[field]).join(', ')})
     VALUES (${fields.map((_, index) => `$${index + 1}`).join(', ')})
     RETURNING ${STORED_FIELDS}`,
    fields.map((field) => campaign[field]),
  );
  return rows[0];
}

/** Changes only the given fields. Their names are looked up in COLUMNS, see SORT_SQL. */
export async function updateCampaign(client, id, changes) {
  const fields = Object.keys(changes);
  const assignments = fields.map((field, index) => `${COLUMNS[field]} = $${index + 2}`);

  const { rows } = await client.query(
    `UPDATE campaigns
     SET ${assignments.join(', ')}, updated_at = now()
     WHERE id = $1
     RETURNING ${STORED_FIELDS}`,
    [id, ...fields.map((field) => changes[field])],
  );
  return rows[0];
}

export async function assignCampaigns(client, ids, userId) {
  await client.query(
    `UPDATE campaigns SET assigned_user_id = $2, updated_at = now() WHERE id = ANY($1)`,
    [ids, userId],
  );
}

export async function archiveCampaigns(client, ids) {
  await client.query(
    `UPDATE campaigns
     SET status = 'archived', archived_at = now(), updated_at = now()
     WHERE id = ANY($1)`,
    [ids],
  );
}

/** Paused, so nothing becomes active by accident. */
export async function restoreCampaign(client, id) {
  await client.query(
    `UPDATE campaigns
     SET status = 'paused', archived_at = NULL, updated_at = now()
     WHERE id = $1`,
    [id],
  );
}

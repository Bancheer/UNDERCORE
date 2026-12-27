import { pool } from '../config/database.js';
import { buildCampaignConditions, toWhere } from './campaignFilters.js';
import { METRICS_SQL, TOTALS_SQL } from './metricsSql.js';

/** Daily rows of the period that belong to the chosen campaigns. */
function buildDailyRows({ from, to, ...filters }) {
  const params = [from, to];
  const conditions = buildCampaignConditions(filters, params);

  return {
    params,
    sql: `
      FROM campaign_statistics s
      JOIN campaigns c ON c.id = s.campaign_id
      ${toWhere(['s.date BETWEEN $1 AND $2', ...conditions])}`,
  };
}

/** Totals of the whole period. Always one row, even without statistics. */
export async function getTotals(filters) {
  const daily = buildDailyRows(filters);
  const { rows } = await pool.query(
    `SELECT ${METRICS_SQL} FROM (SELECT ${TOTALS_SQL} ${daily.sql}) t`,
    daily.params,
  );
  return rows[0];
}

/** Campaigns that have statistics in the period, for the totals of a report. */
export async function countCampaignsWithStatistics(filters) {
  const daily = buildDailyRows(filters);
  const { rows } = await pool.query(
    `SELECT COUNT(DISTINCT s.campaign_id) AS count ${daily.sql}`,
    daily.params,
  );
  return rows[0].count;
}

export async function countActiveCampaigns(filters) {
  const params = [];
  const conditions = buildCampaignConditions(filters, params);
  const { rows } = await pool.query(
    `SELECT COUNT(*) AS count
     FROM campaigns c
     ${toWhere([`c.status = 'active'`, ...conditions])}`,
    params,
  );
  return rows[0].count;
}

/** The first day in the whole table, or null when it is empty. */
export async function getFirstStatisticsDate() {
  const { rows } = await pool.query('SELECT MIN(date) AS date FROM campaign_statistics');
  return rows[0].date;
}

/**
 * One row per day. generate_series creates every day of the period, so a day without
 * statistics becomes a zero on the chart instead of a gap.
 * If the whole period is empty, there are no rows at all.
 */
export async function getDailyTotals(filters) {
  const daily = buildDailyRows(filters);
  const { rows } = await pool.query(
    `WITH t AS (SELECT s.date, ${TOTALS_SQL} ${daily.sql} GROUP BY s.date)
     SELECT days.day::date AS date, ${METRICS_SQL}
     FROM generate_series($1::date, $2::date, '1 day') AS days (day)
     LEFT JOIN t ON t.date = days.day::date
     WHERE EXISTS (SELECT FROM t)
     ORDER BY days.day`,
    daily.params,
  );
  return rows;
}

/** SUM(...) OVER () adds up the spend of all rows of the result, it is the 100%. */
export async function getSourceTotals(filters) {
  const daily = buildDailyRows(filters);
  const { rows } = await pool.query(
    `SELECT
       ts.id,
       ts.name,
       ROUND(t.spend / SUM(t.spend) OVER () * 100, 2)::float8 AS "spendShare",
       ${METRICS_SQL}
     FROM (
       SELECT c.traffic_source_id, ${TOTALS_SQL} ${daily.sql}
       GROUP BY c.traffic_source_id
       HAVING SUM(s.spend) > 0
     ) t
     JOIN traffic_sources ts ON ts.id = t.traffic_source_id
     ORDER BY t.spend DESC, ts.id`,
    daily.params,
  );
  return rows;
}

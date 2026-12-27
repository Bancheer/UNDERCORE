import { pool } from '../config/database.js';
import { buildCampaignConditions, toWhere } from './campaignFilters.js';
import { METRIC, METRICS_SQL, TOTALS_SQL } from './metricsSql.js';

/**
 * Ways to group daily rows. id tells the groups apart, name is shown to people.
 * As in SORT_SQL of campaignRepository.js, the client only chooses a key.
 */
const DIMENSIONS = {
  campaign: { id: 'c.id', name: 'c.name' },
  source: { id: 'ts.id', name: 'ts.name' },
  country: { id: 'c.country_code', name: 'c.country_code' },
  vertical: { id: 'c.vertical', name: 'c.vertical' },
  buyer: { id: 'u.id', name: 'u.full_name' },
  day: { id: 's.date', name: `to_char(s.date, 'YYYY-MM-DD')`, isTime: true },
  // date_trunc returns the first moment of the period. A week starts on Monday.
  week: {
    id: `date_trunc('week', s.date)::date`,
    name: `'Week of ' || to_char(date_trunc('week', s.date), 'YYYY-MM-DD')`,
    isTime: true,
  },
  month: {
    id: `date_trunc('month', s.date)::date`,
    name: `to_char(s.date, 'YYYY-MM')`,
    isTime: true,
  },
  // 1 is Monday and 7 is Sunday
  weekday: {
    id: 'EXTRACT(ISODOW FROM s.date)::int',
    name: `to_char(s.date, 'Dy')`,
    isTime: true,
  },
};
export const REPORT_GROUPS = Object.keys(DIMENSIONS);

export function isTimeGroup(groupBy) {
  return DIMENSIONS[groupBy].isTime === true;
}

/** The same rule as in compareMetrics.js: percent of the previous value without its sign. */
function getChangeSql(metric) {
  const previous = METRIC[metric].replaceAll('t.', 'p.');
  return `100.0 * (${METRIC[metric]} - ${previous}) / NULLIF(ABS(${previous}), 0)`;
}

const CHANGE_SQL = {
  spendChange: getChangeSql('spend'),
  revenueChange: getChangeSql('revenue'),
  profitChange: getChangeSql('profit'),
};

const SORT_SQL = {
  ...METRIC,
  ...CHANGE_SQL,
  id: 't.id',
  name: 'lower(t.name)',
  campaigns: 't.campaigns',
};
export const REPORT_SORT_KEYS = Object.keys(SORT_SQL);

const CHANGE_COLUMNS = Object.entries(CHANGE_SQL)
  .map(([name, sql]) => `ROUND(${sql}, 2)::float8 AS "${name}"`)
  .join(',\n  ');

/**
 * One row per group. "t" is the period and "p" the period before it, both already added
 * up, and LEFT JOIN keeps a group that is new. Without previousRange "p" is empty,
 * and all changes become NULL.
 */
export async function getReportRows({ previousRange, groupBy, sort, order, ...filters }) {
  const { id, name } = DIMENSIONS[groupBy];
  const params = [
    filters.from,
    filters.to,
    previousRange?.from ?? null,
    previousRange?.to ?? null,
  ];
  const conditions = buildCampaignConditions(filters, params);

  const buildGroups = (from, to) => `
    SELECT
      ${id} AS id,
      ${name} AS name,
      COUNT(DISTINCT c.id) AS campaigns,
      ${TOTALS_SQL}
    FROM campaign_statistics s
    JOIN campaigns c ON c.id = s.campaign_id
    JOIN traffic_sources ts ON ts.id = c.traffic_source_id
    JOIN users u ON u.id = c.assigned_user_id
    ${toWhere([`s.date BETWEEN ${from} AND ${to}`, ...conditions])}
    GROUP BY 1, 2`;

  const { rows } = await pool.query(
    `WITH t AS (${buildGroups('$1', '$2')}),
          p AS (${buildGroups('$3::date', '$4::date')})
     SELECT t.id, t.name, t.campaigns, ${METRICS_SQL}, ${CHANGE_COLUMNS}
     FROM t
     LEFT JOIN p ON p.id = t.id
     ORDER BY ${SORT_SQL[sort]} ${order === 'asc' ? 'ASC' : 'DESC'} NULLS LAST, t.id`,
    params,
  );
  return rows;
}

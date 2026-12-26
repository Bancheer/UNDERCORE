import { Link } from 'react-router';
import { StatusIndicator } from '../../components/StatusIndicator.jsx';
import { formatCampaignId, formatDate, formatMoney } from '../../utils/format.js';
import { METRIC_COLUMNS, numberColumn, textColumn } from '../shared/metricColumns.jsx';

const name = {
  ...textColumn('name', 'Campaign'),
  render: (row) => (
    <Link to={`/campaigns/${row.id}`} title={row.name}>
      {row.name}
    </Link>
  ),
};
const status = {
  ...textColumn('status', 'Status'),
  render: (row) => <StatusIndicator state={row.status} />,
};

/** The short set for the Overview page. */
export const OVERVIEW_COLUMNS = [
  name,
  status,
  textColumn('trafficSource', 'Source', (row) => row.trafficSource.name),
  textColumn('countryCode', 'Geo'),
  METRIC_COLUMNS.spend,
  METRIC_COLUMNS.revenue,
  METRIC_COLUMNS.profit,
  METRIC_COLUMNS.roi,
  METRIC_COLUMNS.clicks,
  METRIC_COLUMNS.conversions,
  METRIC_COLUMNS.cpa,
  METRIC_COLUMNS.conversionRate,
];

/** The full set for the Campaigns page and for CSV files. */
export const CAMPAIGN_COLUMNS = [
  ...OVERVIEW_COLUMNS,
  METRIC_COLUMNS.cpc,
  numberColumn('dailyBudget', 'Daily budget', formatMoney),
  textColumn('vertical', 'Vertical'),
  textColumn('assignedUser', 'Media buyer', (row) => row.assignedUser.name),
  {
    ...numberColumn('id', 'ID', formatCampaignId),
    getValue: (row) => formatCampaignId(row.id),
  },
  numberColumn('createdAt', 'Created', formatDate),
];

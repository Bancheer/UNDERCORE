import { RoiBar } from '../../components/RoiBar.jsx';
import { SignedValue } from '../../components/SignedValue.jsx';
import { StatusIndicator } from '../../components/StatusIndicator.jsx';
import {
  formatCampaignId,
  formatDate,
  formatInteger,
  formatMoney,
  formatPercent,
  formatSignedMoney,
} from '../../utils/format.js';

/*
 * One description of the columns for the table and for the CSV file.
 * render:   what the table shows.
 * getValue: the raw value for CSV, without "$" and "%", so Excel can count with it.
 */

function numberColumn(key, label, format) {
  return {
    key,
    label,
    isNumeric: true,
    isSortable: true,
    render: (row) => format(row[key]),
    getValue: (row) => row[key],
  };
}

const name = {
  key: 'name',
  label: 'Campaign',
  isSortable: true,
  render: (row) => <span title={row.name}>{row.name}</span>,
  getValue: (row) => row.name,
};
const status = {
  key: 'status',
  label: 'Status',
  isSortable: true,
  render: (row) => <StatusIndicator state={row.status} />,
  getValue: (row) => row.status,
};
const source = {
  key: 'trafficSource',
  label: 'Source',
  isSortable: true,
  render: (row) => row.trafficSource.name,
  getValue: (row) => row.trafficSource.name,
};
const country = {
  key: 'countryCode',
  label: 'Geo',
  isSortable: true,
  render: (row) => row.countryCode,
  getValue: (row) => row.countryCode,
};
const profit = {
  ...numberColumn('profit', 'Profit'),
  render: (row) => <SignedValue value={row.profit} format={formatSignedMoney} />,
};
const roi = {
  ...numberColumn('roi', 'ROI'),
  render: (row) => <RoiBar value={row.roi} />,
};

/** The short set for the Overview page. */
export const OVERVIEW_COLUMNS = [
  name,
  status,
  source,
  country,
  numberColumn('spend', 'Spend', formatMoney),
  numberColumn('revenue', 'Revenue', formatMoney),
  profit,
  roi,
  numberColumn('clicks', 'Clicks', formatInteger),
  numberColumn('conversions', 'Conv.', formatInteger),
  numberColumn('cpa', 'CPA', formatMoney),
  numberColumn('conversionRate', 'CR', formatPercent),
];

/** The full set for the Campaigns page and for CSV files. */
export const CAMPAIGN_COLUMNS = [
  ...OVERVIEW_COLUMNS,
  numberColumn('cpc', 'CPC', formatMoney),
  numberColumn('dailyBudget', 'Daily budget', formatMoney),
  {
    key: 'vertical',
    label: 'Vertical',
    isSortable: true,
    render: (row) => row.vertical,
    getValue: (row) => row.vertical,
  },
  {
    key: 'assignedUser',
    label: 'Media buyer',
    isSortable: true,
    render: (row) => row.assignedUser.name,
    getValue: (row) => row.assignedUser.name,
  },
  {
    ...numberColumn('id', 'ID', formatCampaignId),
    getValue: (row) => formatCampaignId(row.id),
  },
  numberColumn('createdAt', 'Created', formatDate),
];

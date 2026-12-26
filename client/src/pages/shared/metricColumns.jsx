import { RoiBar } from '../../components/RoiBar.jsx';
import { SignedValue } from '../../components/SignedValue.jsx';
import {
  formatInteger,
  formatMoney,
  formatPercent,
  formatSignedMoney,
  formatSignedPercent,
} from '../../utils/format.js';

/*
 * Columns that repeat from table to table.
 * render:   what the table shows.
 * getValue: the raw value for CSV, without "$" and "%", so Excel can count with it.
 */

export function numberColumn(key, label, format) {
  return {
    key,
    label,
    isNumeric: true,
    isSortable: true,
    render: (row) => format(row[key]),
    getValue: (row) => row[key],
  };
}

export function textColumn(key, label, getValue = (row) => row[key]) {
  return { key, label, isSortable: true, render: getValue, getValue };
}

/** A change against the previous period, colored when growth is good. */
export function changeColumn(key, label, isGrowthGood) {
  return {
    ...numberColumn(key, label, formatSignedPercent),
    render: (row) =>
      isGrowthGood ? (
        <SignedValue value={row[key]} format={formatSignedPercent} />
      ) : (
        formatSignedPercent(row[key])
      ),
  };
}

export const METRIC_COLUMNS = {
  campaigns: numberColumn('campaigns', 'Campaigns', formatInteger),
  activeCampaigns: numberColumn('activeCampaigns', 'Active', formatInteger),
  impressions: numberColumn('impressions', 'Impressions', formatInteger),
  spend: numberColumn('spend', 'Spend', formatMoney),
  revenue: numberColumn('revenue', 'Revenue', formatMoney),
  profit: {
    ...numberColumn('profit', 'Profit'),
    render: (row) => <SignedValue value={row.profit} format={formatSignedMoney} />,
  },
  roi: { ...numberColumn('roi', 'ROI'), render: (row) => <RoiBar value={row.roi} /> },
  clicks: numberColumn('clicks', 'Clicks', formatInteger),
  conversions: numberColumn('conversions', 'Conv.', formatInteger),
  cpa: numberColumn('cpa', 'CPA', formatMoney),
  conversionRate: numberColumn('conversionRate', 'CR', formatPercent),
  ctr: numberColumn('ctr', 'CTR', formatPercent),
  cpc: numberColumn('cpc', 'CPC', formatMoney),
};

import { MetricPanel } from '../../components/MetricPanel.jsx';
import {
  formatInteger,
  formatMoney,
  formatPercent,
  formatSignedMoney,
  formatSignedPercent,
} from '../../utils/format.js';
import styles from './KpiGrid.module.css';

const PRIMARY = [
  { key: 'spend', label: 'Total spend', format: formatMoney },
  { key: 'revenue', label: 'Revenue', format: formatMoney, betterWhen: 'up' },
  { key: 'profit', label: 'Net profit', format: formatSignedMoney, betterWhen: 'up' },
  {
    key: 'roi',
    label: 'ROI',
    format: formatSignedPercent,
    betterWhen: 'up',
    changeUnit: 'points',
  },
];
const SECONDARY = [
  { key: 'clicks', label: 'Clicks', format: formatInteger, betterWhen: 'up' },
  { key: 'conversions', label: 'Conversions', format: formatInteger, betterWhen: 'up' },
  {
    key: 'conversionRate',
    label: 'Conv. rate',
    format: formatPercent,
    betterWhen: 'up',
    changeUnit: 'points',
  },
  { key: 'cpa', label: 'CPA', format: formatMoney, betterWhen: 'down' },
  { key: 'cpc', label: 'CPC', format: formatMoney, betterWhen: 'down' },
];

/** summary and days are null while they are loading. */
export function KpiGrid({ summary, days }) {
  function renderMetric({ key, format, ...metric }, isPrimary) {
    return (
      <MetricPanel
        key={key}
        {...metric}
        isPrimary={isPrimary}
        value={summary && format(summary.current[key])}
        change={summary ? (summary.changes?.[key] ?? null) : undefined}
        trend={isPrimary ? (days ?? []).map((day) => day[key]) : undefined}
      />
    );
  }

  return (
    <div className={styles.kpi}>
      <dl className={styles.primary}>
        {PRIMARY.map((metric) => renderMetric(metric, true))}
      </dl>
      <dl className={styles.secondary}>
        {SECONDARY.map((metric) => renderMetric(metric, false))}
        <MetricPanel
          label="Active campaigns"
          value={summary && formatInteger(summary.activeCampaigns)}
          note="Right now"
        />
      </dl>
    </div>
  );
}

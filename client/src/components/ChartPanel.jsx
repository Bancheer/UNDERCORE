import { useId, useState } from 'react';
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  formatCompactMoney,
  formatDate,
  formatMoney,
  formatShortDate,
  formatSignedMoney,
} from '../utils/format.js';
import styles from './ChartPanel.module.css';
import { Panel } from './Panel.jsx';
import { SkeletonLoader } from './SkeletonLoader.jsx';
import { Tabs } from './Tabs.jsx';

const SERIES = [
  { key: 'revenue', label: 'Revenue', format: formatMoney },
  { key: 'spend', label: 'Spend', format: formatMoney },
  { key: 'profit', label: 'Profit', format: formatSignedMoney },
];
const VIEWS = [
  { value: 'chart', label: 'Chart' },
  { value: 'table', label: 'Table' },
];
const AXIS_TEXT = {
  fill: 'var(--text-muted)',
  fontSize: 11,
  fontFamily: 'IBM Plex Mono',
};

/** Revenue, spend and profit by day. The table view shows the same numbers. */
export function ChartPanel({ label, title, days, fallback }) {
  const [view, setView] = useState('chart');
  const [hiddenKeys, setHiddenKeys] = useState([]);

  function toggleSeries(key) {
    setHiddenKeys((current) =>
      current.includes(key) ? current.filter((item) => item !== key) : [...current, key],
    );
  }

  return (
    <Panel
      label={label}
      title={title}
      actions={
        <div className={styles.actions}>
          {view === 'chart' && (
            <div className={styles.legend} role="group" aria-label="Chart series">
              {SERIES.map((series) => (
                <button
                  key={series.key}
                  type="button"
                  className={styles.legendItem}
                  aria-pressed={!hiddenKeys.includes(series.key)}
                  onClick={() => toggleSeries(series.key)}
                >
                  <span
                    className={`${styles.swatch} ${styles[series.key]}`}
                    aria-hidden="true"
                  />
                  {series.label}
                </button>
              ))}
            </div>
          )}
          <div className={styles.views}>
            <Tabs label="View" options={VIEWS} value={view} onChange={setView} />
          </div>
        </div>
      }
    >
      <div className={styles.content}>
        {fallback}
        {!fallback && !days && <SkeletonLoader height="100%" />}
        {!fallback && days && view === 'chart' && (
          <Chart days={days} hiddenKeys={hiddenKeys} />
        )}
        {!fallback && days && view === 'table' && <DailyTable days={days} />}
      </div>
    </Panel>
  );
}

function Chart({ days, hiddenKeys }) {
  // Two charts on one page must not share the ids of their patterns.
  const patternId = useId();
  const isVisible = (key) => !hiddenKeys.includes(key);

  // A chart needs numbers. Exact values for the tooltip stay in "days" as strings.
  const points = days.map((day) => {
    const profit = Number(day.profit);
    return {
      day,
      date: day.date,
      revenue: Number(day.revenue),
      spend: Number(day.spend),
      gain: Math.max(profit, 0),
      loss: Math.min(profit, 0),
    };
  });
  const dot = days.length === 1 ? { r: 3 } : false;

  return (
    <ResponsiveContainer width="100%" height="100%">
      <ComposedChart
        data={points}
        margin={{ top: 16, right: 16, bottom: 0, left: 0 }}
        stackOffset="sign"
      >
        <defs>
          {['profit', 'loss'].map((name) => (
            <pattern
              key={name}
              id={`${patternId}-${name}`}
              width="4"
              height="4"
              patternUnits="userSpaceOnUse"
              patternTransform="rotate(45)"
            >
              <rect width="4" height="4" fill={`var(--chart-${name})`} opacity="0.2" />
              <rect width="1.5" height="4" fill={`var(--chart-${name})`} />
            </pattern>
          ))}
        </defs>
        <CartesianGrid stroke="var(--border-subtle)" vertical={false} />
        <XAxis
          dataKey="date"
          tick={AXIS_TEXT}
          tickFormatter={formatShortDate}
          tickLine={{ stroke: 'var(--border-strong)' }}
          axisLine={{ stroke: 'var(--border-strong)' }}
          minTickGap={40}
        />
        <YAxis
          tick={AXIS_TEXT}
          tickFormatter={formatCompactMoney}
          tickLine={false}
          axisLine={false}
          width={56}
        />
        <Tooltip
          content={<ChartTooltip isVisible={isVisible} />}
          cursor={{ stroke: 'var(--text-secondary)', strokeWidth: 1, fill: 'none' }}
          isAnimationActive={false}
        />
        {isVisible('profit') && (
          <Bar
            dataKey="gain"
            stackId="profit"
            fill={`url(#${patternId}-profit)`}
            maxBarSize={14}
            isAnimationActive={false}
          />
        )}
        {isVisible('profit') && (
          <Bar
            dataKey="loss"
            stackId="profit"
            fill={`url(#${patternId}-loss)`}
            maxBarSize={14}
            isAnimationActive={false}
          />
        )}
        <ReferenceLine y={0} stroke="var(--text-muted)" />
        {isVisible('spend') && (
          <Line
            dataKey="spend"
            type="step"
            stroke="var(--chart-spend)"
            strokeWidth={1.5}
            dot={dot}
            activeDot={{ r: 3, stroke: 'var(--surface-primary)' }}
            isAnimationActive={false}
          />
        )}
        {isVisible('revenue') && (
          <Line
            dataKey="revenue"
            type="linear"
            stroke="var(--chart-revenue)"
            strokeWidth={2}
            dot={dot}
            activeDot={{ r: 3, stroke: 'var(--surface-primary)' }}
            isAnimationActive={false}
          />
        )}
      </ComposedChart>
    </ResponsiveContainer>
  );
}

/** Recharts passes "active" and "payload" to this component by itself. */
function ChartTooltip({ active, payload, isVisible }) {
  if (!active || !payload?.length) {
    return null;
  }
  const { day } = payload[0].payload;

  return (
    <div className={styles.tooltip}>
      <p className="tech-label">{day.name ?? formatDate(day.date)}</p>
      {SERIES.filter((series) => isVisible(series.key)).map((series) => (
        <p key={series.key} className={styles.tooltipRow}>
          <span className={`${styles.swatch} ${styles[series.key]}`} aria-hidden="true" />
          <span>{series.label}</span>
          <span className={styles.tooltipValue}>{series.format(day[series.key])}</span>
        </p>
      ))}
    </div>
  );
}

function DailyTable({ days }) {
  return (
    <div
      className={styles.tableScroller}
      tabIndex={0}
      role="region"
      aria-label="Daily values"
    >
      <table className={styles.table}>
        <thead>
          <tr>
            <th scope="col">Date</th>
            {SERIES.map((series) => (
              <th key={series.key} scope="col">
                {series.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {days.toReversed().map((day) => (
            <tr key={day.date}>
              <th scope="row">{day.name ?? formatDate(day.date)}</th>
              {SERIES.map((series) => (
                <td key={series.key}>{series.format(day[series.key])}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

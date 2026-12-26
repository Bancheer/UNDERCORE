import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatDate, formatShortDate } from '../utils/format.js';
import styles from './TrendChart.module.css';

const AXIS_TEXT = {
  fill: 'var(--text-muted)',
  fontSize: 11,
  fontFamily: 'IBM Plex Mono',
};

/**
 * One indicator by day, optionally next to the previous period.
 * points: [{ date, current, previous }], numbers or null
 * format: how the tooltip and the axis show a value
 */
export function TrendChart({ points, format, hasPrevious = false }) {
  const dot = points.length === 1 ? { r: 3 } : false;

  return (
    <div className={styles.chart}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={points} margin={{ top: 16, right: 24, bottom: 0, left: 0 }}>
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
            tickFormatter={format}
            tickLine={false}
            axisLine={false}
            width={84}
          />
          <Tooltip
            content={<TrendTooltip format={format} hasPrevious={hasPrevious} />}
            cursor={{ stroke: 'var(--text-secondary)', strokeWidth: 1 }}
            isAnimationActive={false}
          />
          {hasPrevious && (
            <Line
              dataKey="previous"
              stroke="var(--text-muted)"
              strokeWidth={1.5}
              strokeDasharray="4 4"
              dot={dot}
              activeDot={{ r: 3 }}
              isAnimationActive={false}
            />
          )}
          <Line
            dataKey="current"
            stroke="var(--chart-revenue)"
            strokeWidth={2}
            dot={dot}
            activeDot={{ r: 3 }}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Recharts passes "active" and "payload" to this component by itself. */
function TrendTooltip({ active, payload, format, hasPrevious }) {
  if (!active || !payload?.length) {
    return null;
  }
  const point = payload[0].payload;

  return (
    <div className={styles.tooltip}>
      <p className="tech-label">{formatDate(point.date)}</p>
      <p>
        {hasPrevious && 'Current '}
        <span className={styles.value}>{format(point.current)}</span>
      </p>
      {hasPrevious && (
        <p>
          Previous <span className={styles.value}>{format(point.previous)}</span>
        </p>
      )}
    </div>
  );
}

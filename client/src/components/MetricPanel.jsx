import { ArrowDownRight, ArrowRight, ArrowUpRight } from 'lucide-react';
import { formatPoints, formatSignedPercent } from '../utils/format.js';
import styles from './MetricPanel.module.css';
import { SkeletonLoader } from './SkeletonLoader.jsx';
import { Sparkline } from './Sparkline.jsx';

/**
 * One indicator.
 * change: difference with the previous period, null when it cannot be calculated.
 * betterWhen: "up", "down" or undefined. Rising CPA is bad, rising spend is neither.
 * note: a text shown instead of the change.
 */
export function MetricPanel({
  label,
  value,
  change,
  changeUnit = 'percent',
  betterWhen,
  note,
  trend,
  isPrimary = false,
}) {
  return (
    <div className={`${styles.metric} ${isPrimary ? styles.primary : ''}`}>
      <dt className={styles.label}>{label}</dt>
      <dd className={styles.value}>
        {value ?? <SkeletonLoader width="70%" height="1em" />}
      </dd>
      <dd className={styles.details}>
        {note ?? <Change value={change} unit={changeUnit} betterWhen={betterWhen} />}
      </dd>
      {trend && (
        <dd className={styles.trend}>
          <Sparkline values={trend} />
        </dd>
      )}
    </div>
  );
}

function Change({ value, unit, betterWhen }) {
  if (value === undefined) {
    return <SkeletonLoader width="4rem" />;
  }
  if (value === null) {
    return 'No comparison';
  }

  const direction = value > 0 ? 'up' : value < 0 ? 'down' : 'none';
  const Icon = { up: ArrowUpRight, down: ArrowDownRight, none: ArrowRight }[direction];
  const isNeutral = !betterWhen || direction === 'none';
  const tone = isNeutral ? '' : direction === betterWhen ? styles.good : styles.bad;

  return (
    <span className={`${styles.change} ${tone}`}>
      <Icon size={14} strokeWidth={1.5} aria-hidden="true" />
      {unit === 'points' ? formatPoints(value) : formatSignedPercent(value)}
    </span>
  );
}

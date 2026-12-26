import { formatSignedMoney } from '../utils/format.js';
import styles from './ProfitBars.module.css';
import { SignedValue } from './SignedValue.jsx';
import { SkeletonLoader } from './SkeletonLoader.jsx';

/** Profit by group: a loss goes left of the zero line, a gain goes right. */
export function ProfitBars({ rows }) {
  if (!rows) {
    return (
      <div className={styles.list}>
        <SkeletonLoader height="8rem" />
      </div>
    );
  }

  const biggest = Math.max(...rows.map((row) => Math.abs(Number(row.profit)))) || 1;

  return (
    <ul className={styles.list}>
      {rows.map((row) => {
        const share = (Math.abs(Number(row.profit)) / biggest) * 50;
        const side = Number(row.profit) < 0 ? styles.loss : styles.gain;

        return (
          <li key={row.id} className={styles.row}>
            <span className={styles.name} title={row.name}>
              {row.name}
            </span>
            <span className={styles.track} aria-hidden="true">
              <span className={`${styles.bar} ${side}`} style={{ width: `${share}%` }} />
            </span>
            <span className={styles.value}>
              <SignedValue value={row.profit} format={formatSignedMoney} />
            </span>
          </li>
        );
      })}
    </ul>
  );
}

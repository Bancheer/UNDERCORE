import { formatSignedPercent } from '../utils/format.js';
import styles from './RoiBar.module.css';
import { SignedValue } from './SignedValue.jsx';

/** The bar is full at this ROI. Bigger values keep the full length. */
const FULL_SCALE = 100;

/** ROI as a number and as a bar: left of the zero line is a loss, right is a gain. */
export function RoiBar({ value }) {
  if (value === null) {
    return formatSignedPercent(value);
  }

  const length = (Math.min(Math.abs(value), FULL_SCALE) / FULL_SCALE) * 50;
  const side = value < 0 ? styles.loss : styles.gain;

  return (
    <span className={styles.roi}>
      <span className={styles.track} aria-hidden="true">
        <span className={`${styles.bar} ${side}`} style={{ width: `${length}%` }} />
      </span>
      <span className={styles.number}>
        <SignedValue value={value} format={formatSignedPercent} />
      </span>
    </span>
  );
}

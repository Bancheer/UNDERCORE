import styles from './StatusIndicator.module.css';

const LABELS = {
  online: 'Online',
  offline: 'Offline',
  unknown: 'Unknown',
  checking: 'Checking',
};

/** A square marker with a text label, so the state never depends on color alone. */
export function StatusIndicator({ state }) {
  return (
    <span className={`${styles.indicator} ${styles[state]}`}>
      <span className={styles.marker} aria-hidden="true" />
      {LABELS[state]}
    </span>
  );
}

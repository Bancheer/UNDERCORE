import styles from './StatusIndicator.module.css';

const LABELS = {
  online: 'Online',
  offline: 'Offline',
  unknown: 'Unknown',
  checking: 'Checking',
  degraded: 'Degraded',
  active: 'Active',
  paused: 'Paused',
  draft: 'Draft',
  archived: 'Archived',
  connected: 'Connected',
  not_configured: 'Not configured',
  unavailable: 'Unavailable',
  running: 'Running',
  success: 'Success',
  failed: 'Failed',
  inactive: 'Inactive',
};

/** A square marker with a text label, so the state never depends on color alone. */
export function StatusIndicator({ state }) {
  return (
    <span className={`${styles.indicator} ${styles[state]}`}>
      <span className={styles.marker} aria-hidden="true" />
      <span className={styles.label}>{LABELS[state]}</span>
    </span>
  );
}

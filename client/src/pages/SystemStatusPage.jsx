import { RefreshCw } from 'lucide-react';
import { Button } from '../components/Button.jsx';
import { StatusIndicator } from '../components/StatusIndicator.jsx';
import { useSystemStatus } from '../hooks/useSystemStatus.js';
import { formatDuration, formatUtcTime } from '../utils/format.js';
import styles from './SystemStatusPage.module.css';

/** Explains a problem and the next step, or returns null when everything works. */
function getProblemMessage(status) {
  if (status?.api === 'offline') {
    return 'The API is not responding. Start the server with "npm run dev" and check again.';
  }
  if (status?.database === 'offline') {
    return 'The API works, but PostgreSQL is not available. Start PostgreSQL and check DATABASE_URL in the .env file.';
  }
  if (status?.database === 'unknown') {
    return 'The API works, but the database check did not finish. Check again.';
  }
  return null;
}

export function SystemStatusPage() {
  const { status, isLoading, refresh } = useSystemStatus();
  const problemMessage = isLoading ? null : getProblemMessage(status);

  return (
    <>
      <div className={styles.header}>
        <title>System status | UNDERCORE</title>
        <h1>System status</h1>
        <Button onClick={refresh} disabled={isLoading}>
          <RefreshCw size={16} strokeWidth={1.5} aria-hidden="true" />
          Check again
        </Button>
      </div>

      <dl className={styles.grid} aria-busy={isLoading}>
        <div className={styles.cell}>
          <dt className={styles.label}>API</dt>
          <dd className={styles.value}>
            <StatusIndicator state={isLoading ? 'checking' : status.api} />
          </dd>
        </div>
        <div className={styles.cell}>
          <dt className={styles.label}>Database</dt>
          <dd className={styles.value}>
            <StatusIndicator state={isLoading ? 'checking' : status.database} />
          </dd>
        </div>
        <div className={styles.cell}>
          <dt className={styles.label}>Uptime</dt>
          <dd className={styles.value}>{formatDuration(status?.uptimeSeconds)}</dd>
        </div>
        <div className={styles.cell}>
          <dt className={styles.label}>Build</dt>
          <dd className={styles.value}>{status?.version ?? '—'}</dd>
        </div>
      </dl>

      {problemMessage && (
        <p className={styles.problem} role="alert">
          {problemMessage}
        </p>
      )}

      <p className={styles.checkedAt}>Last check {formatUtcTime(status?.checkedAt)}</p>
    </>
  );
}

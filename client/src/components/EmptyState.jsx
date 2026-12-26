import styles from './EmptyState.module.css';

/** Says what is missing and offers the next step. tone="error" is for failures. */
export function EmptyState({ label, title, action, tone = 'neutral', children }) {
  return (
    <div
      className={`${styles.state} ${styles[tone]}`}
      role={tone === 'error' ? 'alert' : undefined}
    >
      <p className={styles.label}>{label}</p>
      <h3 className={styles.title}>{title}</h3>
      <p className={styles.text}>{children}</p>
      {action}
    </div>
  );
}

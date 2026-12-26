import styles from './PageHeader.module.css';

/** label: a technical caption such as "02 // Campaign control". */
export function PageHeader({ label, title, children }) {
  return (
    <header className={styles.header}>
      {/* React moves this tag to <head>, so the browser tab gets the name. */}
      <title>{`${title} | UNDERCORE`}</title>
      <div>
        <p className="tech-label">{label}</p>
        <h1 className={styles.title}>{title}</h1>
      </div>
      <div className={styles.actions}>{children}</div>
    </header>
  );
}

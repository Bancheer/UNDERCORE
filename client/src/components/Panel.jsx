import styles from './Panel.module.css';

/** A rectangular module of the workspace with a title row. */
export function Panel({ label, title, actions, children }) {
  return (
    <section className={styles.panel}>
      <header className={styles.header}>
        <h2 className={styles.title}>
          <span className="tech-label">{label}</span>
          {title}
        </h2>
        {actions}
      </header>
      {children}
    </section>
  );
}

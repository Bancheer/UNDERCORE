import styles from './PanelGrid.module.css';

/** Panels joined into one frame with shared borders. 12 columns on a wide screen. */
export function PanelGrid({ children }) {
  return <div className={styles.grid}>{children}</div>;
}

/** span: how many of the 12 columns the panel takes. */
export function PanelCell({ span = 12, children }) {
  return (
    <div className={styles.cell} style={{ '--span': span }}>
      {children}
    </div>
  );
}

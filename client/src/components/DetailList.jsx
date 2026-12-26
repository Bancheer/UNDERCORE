import styles from './DetailList.module.css';

/** Pairs of a name and a value. items: [{ label, value }] */
export function DetailList({ items }) {
  return (
    <dl className={styles.list}>
      {items.map(({ label, value }) => (
        <div key={label} className={styles.row}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

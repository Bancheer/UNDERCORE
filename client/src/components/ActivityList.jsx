import { formatDateTime } from '../utils/format.js';
import styles from './ActivityList.module.css';

/** Short journal without filters, for one campaign. */
export function ActivityList({ items }) {
  return (
    <ul className={styles.list}>
      {items.map((item) => (
        <li key={item.id} className={styles.item}>
          <span className="tech-label">{formatDateTime(item.createdAt)}</span>
          <span>
            {item.userName} {item.action}
            {item.details && <span className={styles.details}>. {item.details}</span>}
          </span>
        </li>
      ))}
    </ul>
  );
}

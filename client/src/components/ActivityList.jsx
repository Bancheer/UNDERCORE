import { formatActivityDetails } from '../utils/activity.js';
import { formatDateTime } from '../utils/format.js';
import styles from './ActivityList.module.css';

/** Short journal without filters, for one campaign. */
export function ActivityList({ items }) {
  return (
    <ul className={styles.list}>
      {items.map((item) => {
        const details = formatActivityDetails(item.details);
        return (
          <li key={item.id} className={styles.item}>
            <span className="tech-label">{formatDateTime(item.createdAt)}</span>
            <span>
              {item.user?.name ?? 'System'} {item.action}
              {details && <span className={styles.details}>. {details}</span>}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

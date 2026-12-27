import { Link } from 'react-router';
import { formatActivityDetails } from '../utils/activity.js';
import { formatDateTime } from '../utils/format.js';
import styles from './ActivityList.module.css';

/** Short journal without filters. hasObjects: also says what was changed. */
export function ActivityList({ items, hasObjects = false }) {
  return (
    <ul className={styles.list}>
      {items.map((item) => {
        const details = formatActivityDetails(item.details);
        return (
          <li key={item.id} className={styles.item}>
            <span className="tech-label">{formatDateTime(item.createdAt)}</span>
            <span>
              {item.user?.name ?? 'System'} {item.action}
              {hasObjects && <ObjectName item={item} />}
              {details && <span className={styles.details}>. {details}</span>}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

function ObjectName({ item }) {
  return (
    <>
      {': '}
      {item.entityType === 'campaign' ? (
        <Link to={`/campaigns/${item.entityId}`}>{item.entityName}</Link>
      ) : (
        item.entityName
      )}
    </>
  );
}

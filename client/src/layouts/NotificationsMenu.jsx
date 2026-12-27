import { Link } from 'react-router';
import { Dropdown } from '../components/Dropdown.jsx';
import { IconButton } from '../components/IconButton.jsx';
import { NotificationValue } from '../components/NotificationValue.jsx';
import { getNotificationLink } from '../constants/notifications.js';
import { useRequest } from '../hooks/useRequest.js';
import { listNotifications } from '../services/adminService.js';
import { formatDateTime } from '../utils/format.js';
import styles from './NotificationsMenu.module.css';

/** The newest unread notifications. The full list is on its own page. */
export function NotificationsMenu({ icon }) {
  const { data: result, error } = useRequest(listNotifications, {
    state: 'unread',
    limit: 5,
  });
  const count = result?.meta.unread ?? 0;

  return (
    <Dropdown
      label="Notifications"
      align="end"
      renderTrigger={(triggerProps) => (
        <span className={styles.trigger}>
          <IconButton icon={icon} label={`Notifications: ${count}`} {...triggerProps} />
          {count > 0 && <span className={styles.marker} aria-hidden="true" />}
        </span>
      )}
    >
      {(close) => (
        <div className={styles.panel}>
          <div className={styles.header}>
            <h2>Unread: {count}</h2>
            <Link to="/notifications" onClick={close}>
              All notifications
            </Link>
          </div>
          {error && <p className={styles.empty}>Notifications were not loaded.</p>}
          {!error && count === 0 && (
            <p className={styles.empty}>Nothing needs attention.</p>
          )}
          <ul>
            {result?.data.map((item) => (
              <li key={item.id}>
                <Link
                  className={styles.item}
                  to={getNotificationLink(item)}
                  onClick={close}
                >
                  <span className={styles.row}>
                    <span>{item.title}</span>
                    <span className={styles.value}>
                      <NotificationValue item={item} />
                    </span>
                  </span>
                  <span className={styles.campaign}>{item.message}</span>
                  <span className="tech-label">{formatDateTime(item.createdAt)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Dropdown>
  );
}

import { Link } from 'react-router';
import { Dropdown } from '../components/Dropdown.jsx';
import { IconButton } from '../components/IconButton.jsx';
import { useRequest } from '../hooks/useRequest.js';
import { listNotifications } from '../services/dashboardService.js';
import { formatCampaignId, formatDate, formatSignedMoney } from '../utils/format.js';
import styles from './NotificationsMenu.module.css';

export function NotificationsMenu({ icon }) {
  const { data: notifications, error } = useRequest(listNotifications);
  const count = notifications?.length ?? 0;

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
          <h2 className={styles.title}>Notifications</h2>
          {error && <p className={styles.empty}>Notifications were not loaded.</p>}
          {!error && count === 0 && (
            <p className={styles.empty}>No active campaign lost money yesterday.</p>
          )}
          <ul>
            {notifications?.map((item) => (
              <li key={item.id}>
                <Link
                  className={styles.item}
                  to={`/campaigns?search=${formatCampaignId(item.campaignId)}`}
                  onClick={close}
                >
                  <span className={styles.row}>
                    <span>{item.title}</span>
                    <span className={styles.profit}>
                      {formatSignedMoney(item.profit)}
                    </span>
                  </span>
                  <span className={styles.campaign}>{item.campaignName}</span>
                  <span className="tech-label">{formatDate(item.date)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Dropdown>
  );
}

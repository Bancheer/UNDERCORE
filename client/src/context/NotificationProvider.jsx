import { useCallback, useRef, useState } from 'react';
import { Notification } from '../components/Notification.jsx';
import { NotificationContext } from './NotificationContext.js';
import styles from './NotificationProvider.module.css';

const VISIBLE_MS = 5000;

/** Shows short messages in the corner of the screen. */
export function NotificationProvider({ children }) {
  const [notifications, setNotifications] = useState([]);
  const nextId = useRef(1);

  const dismiss = useCallback((id) => {
    setNotifications((current) => current.filter((item) => item.id !== id));
  }, []);

  const notify = useCallback(
    (message, tone = 'success') => {
      const id = nextId.current++;
      setNotifications((current) => [...current, { id, message, tone }]);

      // An error stays until the user closes it, a success message leaves by itself.
      if (tone === 'success') {
        setTimeout(() => dismiss(id), VISIBLE_MS);
      }
    },
    [dismiss],
  );

  return (
    <NotificationContext value={notify}>
      {children}
      {/* role="status" makes screen readers announce new messages. */}
      <div className={styles.region} role="status">
        {notifications.map(({ id, message, tone }) => (
          <Notification
            key={id}
            message={message}
            tone={tone}
            onClose={() => dismiss(id)}
          />
        ))}
      </div>
    </NotificationContext>
  );
}

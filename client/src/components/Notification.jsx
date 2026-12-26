import { X } from 'lucide-react';
import { IconButton } from './IconButton.jsx';
import styles from './Notification.module.css';

/** A short message in the corner. tone: "success" or "error". */
export function Notification({ tone, message, onClose }) {
  return (
    <div className={`${styles.notification} ${styles[tone]}`}>
      <div>
        <p className="tech-label">{tone === 'error' ? 'Failed' : 'Done'}</p>
        <p>{message}</p>
      </div>
      <IconButton icon={X} label="Dismiss" onClick={onClose} />
    </div>
  );
}

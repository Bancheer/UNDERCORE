import { ChevronsUpDown, LogOut, ServerCog } from 'lucide-react';
import { useNavigate } from 'react-router';
import { Menu } from '../components/Menu.jsx';
import styles from './UserMenu.module.css';

const ROLE_LABELS = { admin: 'Administrator', media_buyer: 'Media buyer' };

function getInitials(fullName) {
  return fullName
    .split(' ')
    .map((part) => part[0])
    .join('');
}

/** isCompact: only the avatar, for the top bar and the collapsed sidebar. */
export function UserMenu({ user, isCompact = false }) {
  const navigate = useNavigate();

  if (!user) {
    return null;
  }

  const details = (
    <span className={styles.details}>
      <span className={styles.name}>{user.fullName}</span>
      <span className={styles.role}>{ROLE_LABELS[user.role]}</span>
    </span>
  );

  return (
    <Menu
      label="Account"
      align={isCompact ? 'end' : 'start'}
      header={details}
      items={[
        { label: 'System status', icon: ServerCog, onSelect: () => navigate('/system') },
        { label: 'Sign out', icon: LogOut, onSelect: () => navigate('/login') },
      ]}
      renderTrigger={(triggerProps) => (
        <button
          type="button"
          className={`${styles.trigger} ${isCompact ? styles.compact : ''}`}
          aria-label={`Account menu, ${user.fullName}`}
          {...triggerProps}
        >
          <span className={styles.avatar} aria-hidden="true">
            {getInitials(user.fullName)}
          </span>
          {!isCompact && details}
          {!isCompact && (
            <ChevronsUpDown
              className={styles.icon}
              size={14}
              strokeWidth={1.5}
              aria-hidden="true"
            />
          )}
        </button>
      )}
    />
  );
}

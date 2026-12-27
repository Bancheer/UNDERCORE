import { ChevronsUpDown, LogOut, ServerCog } from 'lucide-react';
import { useNavigate } from 'react-router';
import { Menu } from '../components/Menu.jsx';
import { getRoleLabel } from '../constants/users.js';
import { useAuth } from '../hooks/useAuth.js';
import { useNotify } from '../hooks/useNotify.js';
import styles from './UserMenu.module.css';

function getInitials(fullName) {
  return fullName
    .split(' ')
    .map((part) => part[0])
    .join('');
}

/** isCompact: only the avatar, for the top bar and the collapsed sidebar. */
export function UserMenu({ user, isCompact = false }) {
  const navigate = useNavigate();
  const { signOut } = useAuth();
  const notify = useNotify();

  async function handleSignOut() {
    try {
      await signOut(); // RequireAuth then opens the login page
    } catch (error) {
      // Only the server can delete the cookie. Without it the person is still signed in
      notify(`You are still signed in. ${error.message}`, 'error');
    }
  }

  const details = (
    <span className={styles.details}>
      <span className={styles.name}>{user.fullName}</span>
      <span className={styles.role}>{getRoleLabel(user.role)}</span>
    </span>
  );

  return (
    <Menu
      label="Account"
      align={isCompact ? 'end' : 'start'}
      header={details}
      items={[
        { label: 'System status', icon: ServerCog, onSelect: () => navigate('/system') },
        { label: 'Sign out', icon: LogOut, onSelect: handleSignOut },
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

import { useEffect, useRef } from 'react';
import { Link, NavLink } from 'react-router';
import { Logo } from '../components/Logo.jsx';
import { StatusIndicator } from '../components/StatusIndicator.jsx';
import { Tooltip } from '../components/Tooltip.jsx';
import { NAVIGATION } from '../constants/navigation.js';
import { useDataRefresh } from '../hooks/useDataRefresh.js';
import { useSystemStatus } from '../hooks/useSystemStatus.js';
import styles from './Sidebar.module.css';
import { UserMenu } from './UserMenu.jsx';

export function Sidebar({ user, isCollapsed, isDrawerOpen, onClose }) {
  const { version } = useDataRefresh();
  const sidebarRef = useRef(null);

  useEffect(() => {
    if (isDrawerOpen) {
      sidebarRef.current.querySelector('a').focus();
    }
  }, [isDrawerOpen]);

  const stateClasses = [
    isCollapsed ? styles.collapsed : '',
    isDrawerOpen ? styles.open : '',
  ].join(' ');

  return (
    <aside
      ref={sidebarRef}
      className={`${styles.sidebar} ${stateClasses}`}
      onKeyDown={(event) => event.key === 'Escape' && isDrawerOpen && onClose()}
    >
      <Link to="/" className={styles.brand} aria-label="UNDERCORE" onClick={onClose}>
        <Logo />
        <span className={styles.brandText}>
          <span className={styles.wordmark}>UNDERCORE</span>
          <span className={styles.byline}>By Underdog</span>
        </span>
      </Link>

      <nav className={styles.navigation} aria-label="Main">
        {NAVIGATION.map((group) => (
          <div key={group.title} className={styles.group}>
            <p className={styles.groupTitle}>{group.title}</p>
            <ul>
              {group.items
                .filter((item) => !item.adminOnly || user.role === 'admin')
                .map(({ number, label, path, icon: Icon }) => (
                  <li key={path}>
                    <Tooltip text={label} side="right" disabled={!isCollapsed}>
                      <NavLink
                        to={path}
                        end={path === '/'}
                        className={styles.item}
                        aria-label={label}
                        onClick={onClose}
                      >
                        <Icon size={18} strokeWidth={1.5} aria-hidden="true" />
                        <span className={styles.itemText}>{label}</span>
                        <span className={styles.itemNumber}>{number}</span>
                      </NavLink>
                    </Tooltip>
                  </li>
                ))}
            </ul>
          </div>
        ))}
      </nav>

      <div className={styles.footer}>
        {/* A new key creates the block again, so Refresh repeats the health check. */}
        <SystemStatus key={version} isCollapsed={isCollapsed} onClose={onClose} />
        <UserMenu user={user} isCompact={isCollapsed} />
      </div>
    </aside>
  );
}

function getOverallState({ api, database }) {
  if (api !== 'online') return 'offline';
  return database === 'online' ? 'online' : 'degraded';
}

function SystemStatus({ isCollapsed, onClose }) {
  const { status, isLoading } = useSystemStatus();
  const state = isLoading ? 'checking' : getOverallState(status);

  return (
    <Tooltip text={`System: ${state}`} side="right" disabled={!isCollapsed}>
      <Link to="/system" className={styles.status} onClick={onClose}>
        <span className={styles.statusRow}>
          <span className={styles.statusLabel}>Sys.status</span>
          <StatusIndicator state={state} />
        </span>
        <span className={`${styles.statusRow} ${styles.build}`}>
          <span>Build</span>
          <span>{status?.version ?? '—'}</span>
        </span>
      </Link>
    </Tooltip>
  );
}

import { Bell, Moon, PanelLeft, RefreshCw, Sun } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { IconButton } from '../components/IconButton.jsx';
import { SearchInput } from '../components/SearchInput.jsx';
import { NAVIGATION } from '../constants/navigation.js';
import { useDataRefresh } from '../hooks/useDataRefresh.js';
import { usePreferences } from '../hooks/usePreferences.js';
import { useRequest } from '../hooks/useRequest.js';
import { getSyncStatus } from '../services/adminService.js';
import { formatDateTime } from '../utils/format.js';
import { NotificationsMenu } from './NotificationsMenu.jsx';
import styles from './Topbar.module.css';
import { UserMenu } from './UserMenu.jsx';

function getBreadcrumbs(pathname) {
  for (const group of NAVIGATION) {
    const item = group.items.find((candidate) => candidate.path === pathname);
    if (item) {
      return [group.title, item.label];
    }
  }
  if (pathname.startsWith('/campaigns/')) {
    return ['Campaigns', 'Details'];
  }
  if (pathname.startsWith('/team/')) {
    return ['Team', 'Performance'];
  }
  return pathname === '/system' ? ['System', 'Status'] : ['Workspace', 'Not found'];
}

export function Topbar({ user, onToggleNavigation }) {
  const { preferences, savePreferences } = usePreferences();
  const isDark = preferences.theme === 'dark';
  const { refresh } = useDataRefresh();
  const { data: sync } = useRequest(getSyncStatus);
  const { pathname } = useLocation();
  const [section, page] = getBreadcrumbs(pathname);

  return (
    <header className={styles.topbar}>
      <IconButton
        icon={PanelLeft}
        label="Toggle navigation"
        onClick={onToggleNavigation}
      />
      <p className={styles.breadcrumbs}>
        <span className={styles.section}>{section} / </span>
        <strong>{page}</strong>
      </p>

      <GlobalSearch />

      <dl className={styles.facts}>
        <div className={styles.updated}>
          <dt>Last sync</dt>
          <dd>{formatDateTime(sync?.lastSuccessAt)}</dd>
        </div>
      </dl>

      <div className={styles.controls}>
        <IconButton icon={RefreshCw} label="Refresh data" onClick={refresh} />
        <NotificationsMenu icon={Bell} />
        <IconButton
          icon={isDark ? Sun : Moon}
          label={isDark ? 'Light theme' : 'Dark theme'}
          onClick={() => savePreferences({ theme: isDark ? 'light' : 'dark' })}
        />
        <div className={styles.user}>
          <UserMenu user={user} isCompact />
        </div>
      </div>
    </header>
  );
}

/** Finds campaigns from any page. Ctrl K or Cmd K moves the cursor here. */
function GlobalSearch() {
  const formRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    function handleKeyDown(event) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        formRef.current.elements.query.focus();
      }
    }

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, []);

  function handleSubmit(event) {
    event.preventDefault();
    const query = event.currentTarget.elements.query.value.trim();

    if (query) {
      navigate(`/campaigns?${new URLSearchParams({ search: query })}`);
      event.currentTarget.reset();
    }
  }

  return (
    <form ref={formRef} className={styles.search} role="search" onSubmit={handleSubmit}>
      <SearchInput
        name="query"
        label="Find a campaign"
        placeholder="Find a campaign"
        shortcut="Ctrl K"
      />
    </form>
  );
}

import { useState } from 'react';
import { Outlet, useLocation } from 'react-router';
import { ErrorBoundary } from '../components/ErrorBoundary.jsx';
import { useAuth } from '../hooks/useAuth.js';
import styles from './AppShell.module.css';
import { DemoBar } from './DemoBar.jsx';
import { Sidebar } from './Sidebar.jsx';
import { Topbar } from './Topbar.jsx';

const STORAGE_KEY = 'undercore.sidebarCollapsed';
/** The same number as in AppShell.module.css. */
const DESKTOP_MIN_WIDTH = 1024;

/**
 * The frame around every page after login. On a wide screen the menu can shrink to
 * icons. On a small screen it is hidden and slides over the page.
 */
export function AppShell() {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(
    () => localStorage.getItem(STORAGE_KEY) === 'true',
  );

  function toggleNavigation() {
    if (window.innerWidth < DESKTOP_MIN_WIDTH) {
      setIsDrawerOpen(true);
      return;
    }
    localStorage.setItem(STORAGE_KEY, String(!isCollapsed));
    setIsCollapsed(!isCollapsed);
  }

  function closeDrawer() {
    setIsDrawerOpen(false);
  }

  return (
    <div className={`${styles.shell} ${isCollapsed ? styles.collapsed : ''}`}>
      <Sidebar
        user={user}
        isCollapsed={isCollapsed && !isDrawerOpen}
        isDrawerOpen={isDrawerOpen}
        onClose={closeDrawer}
      />
      {isDrawerOpen && <div className={styles.backdrop} onClick={closeDrawer} />}
      {/* "inert" switches off everything behind the open menu, also for the keyboard. */}
      <div className={styles.workspace} inert={isDrawerOpen}>
        <Topbar user={user} onToggleNavigation={toggleNavigation} />
        {user.isDemo && <DemoBar user={user} />}
        <main className={styles.content}>
          <ErrorBoundary resetKey={pathname}>
            <Outlet />
          </ErrorBoundary>
        </main>
      </div>
    </div>
  );
}

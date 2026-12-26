import { useState } from 'react';
import { Outlet } from 'react-router';
import { useRequest } from '../hooks/useRequest.js';
import { getCurrentUser } from '../services/authService.js';
import styles from './AppShell.module.css';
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
  const { data: user } = useRequest(getCurrentUser);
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
        <main className={styles.content}>
          <Outlet />
        </main>
      </div>
    </div>
  );
}

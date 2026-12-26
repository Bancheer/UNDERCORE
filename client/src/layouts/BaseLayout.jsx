import { Moon, Sun } from 'lucide-react';
import { Link, Outlet } from 'react-router';
import { Button } from '../components/Button.jsx';
import { useTheme } from '../hooks/useTheme.js';
import styles from './BaseLayout.module.css';

/**
 * Temporary frame for Phase 1: a top bar and the current page.
 * AppShell with the sidebar replaces it in the first design iteration.
 */
export function BaseLayout() {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === 'dark';

  return (
    <>
      <header className={styles.topbar}>
        <Link to="/" className={styles.brand}>
          UNDERCORE
        </Link>
        <Button variant="secondary" onClick={toggleTheme}>
          {isDark ? (
            <Sun size={16} strokeWidth={1.5} aria-hidden="true" />
          ) : (
            <Moon size={16} strokeWidth={1.5} aria-hidden="true" />
          )}
          {isDark ? 'Light theme' : 'Dark theme'}
        </Button>
      </header>
      <main className={styles.content}>
        <Outlet />
      </main>
    </>
  );
}

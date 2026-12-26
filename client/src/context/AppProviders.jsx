import { DataRefreshProvider } from './DataRefreshProvider.jsx';
import { NotificationProvider } from './NotificationProvider.jsx';
import { ThemeProvider } from './ThemeProvider.jsx';

/** Everything that all pages share. Used by main.jsx and by the tests. */
export function AppProviders({ children }) {
  return (
    <ThemeProvider>
      <DataRefreshProvider>
        <NotificationProvider>{children}</NotificationProvider>
      </DataRefreshProvider>
    </ThemeProvider>
  );
}

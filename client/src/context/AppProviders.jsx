import { DataRefreshProvider } from './DataRefreshProvider.jsx';
import { NotificationProvider } from './NotificationProvider.jsx';

/** Everything that all pages share. Used by main.jsx and by the tests. */
export function AppProviders({ children }) {
  return (
    <DataRefreshProvider>
      <NotificationProvider>{children}</NotificationProvider>
    </DataRefreshProvider>
  );
}

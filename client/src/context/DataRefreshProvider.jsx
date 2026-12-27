import { useEffect, useState } from 'react';
import { DataRefreshContext } from './DataRefreshContext.js';

const AUTO_REFRESH_MS = 5 * 60_000;

/**
 * One refresh signal for the whole application. refresh() increases the version,
 * and every useRequest() below loads its data again.
 * It also happens by itself, because the server synchronizes statistics in the background.
 */
export function DataRefreshProvider({ children }) {
  const [version, setVersion] = useState(1);

  function refresh() {
    setVersion((current) => current + 1);
  }

  useEffect(() => {
    const timer = setInterval(() => {
      // A tab that nobody looks at does not disturb the server
      if (document.visibilityState === 'visible') {
        setVersion((current) => current + 1);
      }
    }, AUTO_REFRESH_MS);
    return () => clearInterval(timer);
  }, []);

  return <DataRefreshContext value={{ version, refresh }}>{children}</DataRefreshContext>;
}

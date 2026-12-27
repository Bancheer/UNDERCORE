import { useState } from 'react';
import { DataRefreshContext } from './DataRefreshContext.js';

/**
 * One refresh signal for the whole application. refresh() increases the version,
 * and every useRequest() below loads its data again.
 */
export function DataRefreshProvider({ children }) {
  const [version, setVersion] = useState(1);

  function refresh() {
    setVersion((current) => current + 1);
  }

  return <DataRefreshContext value={{ version, refresh }}>{children}</DataRefreshContext>;
}

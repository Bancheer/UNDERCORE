import { useState } from 'react';
import { DataRefreshContext } from './DataRefreshContext.js';

/**
 * One refresh signal for the whole application. refresh() increases the version,
 * and every useRequest() below loads its data again.
 */
export function DataRefreshProvider({ children }) {
  const [state, setState] = useState(() => ({ version: 1, refreshedAt: new Date() }));

  function refresh() {
    setState(({ version }) => ({ version: version + 1, refreshedAt: new Date() }));
  }

  return (
    <DataRefreshContext value={{ ...state, refresh }}>{children}</DataRefreshContext>
  );
}

import { use } from 'react';
import { DataRefreshContext } from '../context/DataRefreshContext.js';

/** Returns { version, refreshedAt, refresh }. */
export function useDataRefresh() {
  const context = use(DataRefreshContext);

  if (context === null) {
    throw new Error('useDataRefresh must be used inside DataRefreshProvider');
  }

  return context;
}

import { createContext } from 'react';

/** Value: { version, refreshedAt, refresh }. useDataRefresh() reads it. */
export const DataRefreshContext = createContext(null);

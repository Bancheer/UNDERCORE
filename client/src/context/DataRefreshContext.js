import { createContext } from 'react';

/** Value: { version, refresh }. useDataRefresh() reads it. */
export const DataRefreshContext = createContext(null);

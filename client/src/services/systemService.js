import { apiGet } from './apiClient.js';

/**
 * Asks the backend about itself and about the database.
 * allSettled waits for both answers even if one request fails, because
 * "API works, database does not" is a valid result here, not an exception.
 */
export async function getSystemStatus({ signal } = {}) {
  const [health, readiness] = await Promise.allSettled([
    apiGet('/health', { signal }),
    apiGet('/ready', { signal }),
  ]);

  signal?.throwIfAborted();

  const isApiOnline = health.status === 'fulfilled';

  return {
    api: isApiOnline ? 'online' : 'offline',
    database: getDatabaseState(isApiOnline, readiness),
    version: isApiOnline ? health.value.version : null,
    uptimeSeconds: isApiOnline ? health.value.uptimeSeconds : null,
    checkedAt: new Date(),
  };
}

function getDatabaseState(isApiOnline, readiness) {
  if (isApiOnline && readiness.status === 'fulfilled') {
    return 'online';
  }
  if (isApiOnline && readiness.reason.code === 'DATABASE_UNAVAILABLE') {
    return 'offline';
  }
  // Only the API can see the database. Without its answer the state is unknown.
  return 'unknown';
}

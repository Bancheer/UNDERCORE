import { apiGet, apiGetFile } from './apiClient.js';

export function getDashboardSummary(query) {
  return apiGet('/dashboard/summary', { query });
}

export function getDashboardChart(query) {
  return apiGet('/dashboard/chart', { query });
}

export function getSourceDistribution(query) {
  return apiGet('/dashboard/sources', { query });
}

/** Every day of the period next to the same day of the previous one. */
export function getTrend(query) {
  return apiGet('/dashboard/trend', { query });
}

export function getReport(query) {
  return apiGet('/reports', { query });
}

/** columns: keys of the visible columns */
export function exportReport({ columns, ...query }) {
  return apiGetFile('/reports/export', { ...query, columns: columns.join(',') });
}

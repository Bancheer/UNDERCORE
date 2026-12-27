import { apiGet, apiGetFile, apiGetPage, apiPatch, apiPost } from './apiClient.js';

/*
 * One function per address of the API. Components call these functions and do not know
 * addresses, so a change of the API is repaired here and not on every page.
 */

const LIST_FILTERS = [
  'from',
  'to',
  'status',
  'performance',
  'search',
  'sourceId',
  'country',
  'vertical',
  'userId',
  'sort',
  'order',
];

/** The address of a page also keeps things such as "range". The API refuses them. */
function pickFilters(query) {
  return Object.fromEntries(LIST_FILTERS.map((name) => [name, query[name]]));
}

export function listCampaigns({ page, limit, ...query }) {
  return apiGetPage('/campaigns', { ...pickFilters(query), page, limit });
}

/** A CSV file with every campaign that matches the filters, not only one page. */
export function exportCampaigns(query) {
  return apiGetFile('/campaigns/export', pickFilters(query));
}

export function getCampaign({ id, ...range }) {
  return apiGet(`/campaigns/${id}`, { query: range });
}

/** Sources and media buyers for filters and forms, as options of a <select>. */
export async function getFilterOptions() {
  const { sources, buyers } = await apiGet('/campaigns/options');

  return {
    sources: sources.map(({ id, name, isArchived }) => ({
      value: String(id),
      label: isArchived ? `${name} (archived)` : name,
      isAvailable: !isArchived,
    })),
    buyers: buyers.map(({ id, name, isActive }) => ({
      value: String(id),
      label: isActive ? name : `${name} (inactive)`,
      isAvailable: isActive,
    })),
  };
}

/** A form holds only texts, and the API expects ids as numbers. */
function toCampaignBody(values) {
  return {
    ...values,
    trafficSourceId: Number(values.trafficSourceId),
    assignedUserId: Number(values.assignedUserId),
  };
}

export function createCampaign(values) {
  return apiPost('/campaigns', toCampaignBody(values));
}

export function updateCampaign(id, values) {
  return apiPatch(`/campaigns/${id}`, toCampaignBody(values));
}

export function setCampaignStatus(id, status) {
  return apiPatch(`/campaigns/${id}`, { status });
}

export function duplicateCampaign(id) {
  return apiPost(`/campaigns/${id}/duplicate`);
}

export function archiveCampaigns(ids) {
  return apiPost('/campaigns/bulk-archive', { ids });
}

export function restoreCampaign(id) {
  return apiPost(`/campaigns/${id}/restore`);
}

export function getCampaignStatistics({ id, ...range }) {
  return apiGet(`/campaigns/${id}/statistics`, { query: range });
}

/** Counters are numbers, but money stays text: see "Деньги" in docs/api/README.md. */
function toStatisticsBody({ impressions, clicks, conversions, spend, revenue }) {
  return {
    impressions: Number(impressions),
    clicks: Number(clicks),
    conversions: Number(conversions),
    spend,
    revenue,
  };
}

export function addStatistics(campaignId, { date, ...values }) {
  return apiPost(`/campaigns/${campaignId}/statistics`, {
    date,
    ...toStatisticsBody(values),
  });
}

export function updateStatistics(id, values) {
  return apiPatch(`/statistics/${id}`, toStatisticsBody(values));
}

export function listNotes({ campaignId }) {
  return apiGet(`/campaigns/${campaignId}/notes`);
}

export function addNote(campaignId, body) {
  return apiPost(`/campaigns/${campaignId}/notes`, { body });
}

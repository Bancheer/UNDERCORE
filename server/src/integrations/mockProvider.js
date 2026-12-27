import { z } from 'zod';
import { getJson, parseResponse } from './httpClient.js';
import { ProviderError } from './ProviderError.js';

const PAGE_SIZE = 500;
// Protection from a provider that always promises one more page
const MAX_PAGES = 200;

const count = z.int().min(0);
const money = z.string().regex(/^\d+(\.\d+)?$/);

const pageOf = (row) =>
  z.object({ data: z.array(row), pagination: z.object({ total_pages: count }) });

const campaignPage = pageOf(
  z
    .object({ id: z.string().min(1), name: z.string().min(1), status: z.string() })
    .transform(({ id, name, status }) => ({ externalId: id, name, status })),
);
const statisticsPage = pageOf(
  z
    .object({
      campaign_id: z.string().min(1),
      date: z.iso.date(),
      impressions: count,
      clicks: count,
      conversions: count,
      spend: money,
      revenue: money,
    })
    .transform(({ campaign_id: externalId, ...numbers }) => ({ externalId, ...numbers })),
);

/** The provider of the local mock-api service. See providers.js for the interface. */
export function createMockProvider({ url, apiKey }) {
  const headers = { 'X-Api-Key': apiKey };

  async function getAllPages(path, schema, { signal, ...query } = {}) {
    const rows = [];
    for (let page = 1; page <= MAX_PAGES; page += 1) {
      const address = new URL(path, url);
      address.search = new URLSearchParams({ ...query, page, limit: PAGE_SIZE });

      const body = parseResponse(schema, await getJson(address, { headers, signal }));
      rows.push(...body.data);
      if (page >= body.pagination.total_pages) {
        return rows;
      }
    }
    throw new ProviderError('INVALID_RESPONSE', 'The provider sent too many pages');
  }

  return {
    /** Asks for one campaign: /api/health would not show that the key is wrong. */
    async testConnection() {
      const address = new URL('/api/campaigns?limit=1', url);
      parseResponse(campaignPage, await getJson(address, { headers }));
    },
    getCampaigns: () => getAllPages('/api/campaigns', campaignPage),
    getStatistics: ({ from, to, signal }) =>
      getAllPages('/api/statistics', statisticsPage, { from, to, signal }),
    getCampaignStatistics: (externalId, { from, to, signal }) =>
      getAllPages(`/api/statistics/${encodeURIComponent(externalId)}`, statisticsPage, {
        from,
        to,
        signal,
      }),
  };
}

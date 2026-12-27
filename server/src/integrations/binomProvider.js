import { z } from 'zod';
import { addDays, getToday } from '../utils/dates.js';
import { getJson, parseResponse } from './httpClient.js';
import { ProviderError } from './ProviderError.js';

/*
 * Binom Tracker v1, read only. Written from https://docs.binom.org/api.php and
 * NEVER TESTED WITH A REAL TRACKER. What the documentation says:
 * - the address of the Campaigns report plus &api_key=... returns the report as JSON;
 * - date=12 with date_s and date_e is a period of whole days, status=all and val_page=all
 *   remove the limits;
 * - an error comes as {"error": "..."}.
 *
 * Binom v2 has another API. Its reference is open only inside a tracker (/api/doc), so
 * it is not supported here.
 */
const CUSTOM_DATES = '12';

/** "2,038" and "20.38000" are numbers sent as text. Thousands may have a comma. */
const numberText = z
  .union([z.string(), z.number()])
  .transform((value) => String(value).replaceAll(',', ''))
  .pipe(z.string().regex(/^\d+(\.\d+)?$/));
const count = numberText.transform(Number).pipe(z.int());

const reportRow = z
  .object({
    id: z.union([z.string().min(1), z.number()]).transform(String),
    name: z.string(),
    status: z.union([z.string(), z.number()]).transform(String),
    clicks: count,
    leads: count,
    // The table in the documentation says "cost" and "revenue", but its example of an
    // answer has "spend" and "rev". Both spellings are accepted.
    cost: numberText.optional(),
    spend: numberText.optional(),
    revenue: numberText.optional(),
    rev: numberText.optional(),
  })
  .transform(({ cost, spend, revenue, rev, ...row }) => ({
    ...row,
    spend: spend ?? cost,
    revenue: rev ?? revenue,
  }))
  .refine((row) => row.spend !== undefined && row.revenue !== undefined, {
    path: ['spend'],
  });
const report = z.array(reportRow);

/** reportUrl: the address of the Campaigns report, copied from the browser. */
export function createBinomProvider({ reportUrl, apiKey }) {
  async function getReport(from, to, signal) {
    const address = new URL(reportUrl);
    const query = {
      date: CUSTOM_DATES,
      date_s: from,
      date_e: to,
      status: 'all',
      val_page: 'all',
      api_key: apiKey,
    };
    for (const [name, value] of Object.entries(query)) {
      address.searchParams.set(name, value);
    }

    const body = await getJson(address, { signal });
    if (body?.error) {
      // The text of the tracker is not shown: nobody knows what it may contain
      throw new ProviderError('REQUEST_REJECTED', 'The tracker returned an error');
    }
    return parseResponse(report, body);
  }

  /** The report adds up a whole period, so every day needs its own request. */
  async function getStatistics({ from, to, signal }) {
    const rows = [];
    for (let date = from; date <= to; date = addDays(date, 1)) {
      const campaigns = await getReport(date, date, signal);
      rows.push(
        ...campaigns.map(({ id, clicks, leads, spend, revenue }) => ({
          externalId: id,
          date,
          // A tracker sees people only after the click
          impressions: 0,
          clicks,
          conversions: leads,
          spend,
          revenue,
        })),
      );
    }
    return rows;
  }

  return {
    async testConnection() {
      await getReport(getToday(), getToday());
    },
    async getCampaigns() {
      const campaigns = await getReport(getToday(), getToday());
      return campaigns.map(({ id, name, status }) => ({ externalId: id, name, status }));
    },
    getStatistics,
    async getCampaignStatistics(externalId, period) {
      const rows = await getStatistics(period);
      return rows.filter((row) => row.externalId === externalId);
    },
  };
}

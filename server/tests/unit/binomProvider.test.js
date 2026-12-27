import { createServer } from 'node:http';
import { afterEach, describe, expect, it } from 'vitest';
import { createBinomProvider } from '../../src/integrations/binomProvider.js';

/*
 * The answers repeat the example from https://docs.binom.org/api.php. They check that the
 * adapter follows the documentation, not that it works with a real tracker.
 */
const ROW = {
  id: '10',
  status: '1',
  name: 'Test Camp',
  clicks: '2038',
  profit: '-11.28000',
  leads: '92',
  rev: '9.10000',
  spend: '20.38000',
};

let server;
let requests;

async function connect(body) {
  requests = [];
  server = createServer((req, res) => {
    requests.push(new URL(req.url, 'http://tracker').searchParams);
    res.end(JSON.stringify(body));
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  return createBinomProvider({
    reportUrl: `http://127.0.0.1:${server.address().port}/?page=Campaigns&date=1`,
    apiKey: 'secret-key',
  });
}
afterEach(() => server.close());

describe('Binom provider', () => {
  it('asks for every day separately and returns common rows', async () => {
    const provider = await connect([ROW]);
    const rows = await provider.getStatistics({ from: '2026-01-14', to: '2026-01-15' });

    expect(rows).toEqual(
      ['2026-01-14', '2026-01-15'].map((date) => ({
        externalId: '10',
        date,
        impressions: 0,
        clicks: 2038,
        conversions: 92,
        spend: '20.38000',
        revenue: '9.10000',
      })),
    );
    // The parameters of the copied address stay, the period is replaced
    expect(Object.fromEntries(requests[0])).toEqual({
      page: 'Campaigns',
      date: '12',
      date_s: '2026-01-14',
      date_e: '2026-01-14',
      status: 'all',
      val_page: 'all',
      api_key: 'secret-key',
    });
  });

  it('accepts the other documented field names and a comma in thousands', async () => {
    const { rev, spend, ...rest } = ROW;
    const provider = await connect([
      { ...rest, clicks: '2,038', cost: spend, revenue: rev },
    ]);
    const [row] = await provider.getCampaignStatistics('10', {
      from: '2026-01-15',
      to: '2026-01-15',
    });
    expect(row).toMatchObject({ clicks: 2038, spend: '20.38000', revenue: '9.10000' });
  });

  it('lists campaigns', async () => {
    const provider = await connect([ROW]);
    expect(await provider.getCampaigns()).toEqual([
      { externalId: '10', name: 'Test Camp', status: '1' },
    ]);
  });

  it.each([
    [{ error: 'secret-key is wrong' }, 'REQUEST_REJECTED'],
    [{ unexpected: true }, 'INVALID_RESPONSE'],
    [[{ ...ROW, spend: undefined }], 'INVALID_RESPONSE'],
  ])('reports %j without showing the key', async (body, code) => {
    const provider = await connect(body);
    const error = await provider.testConnection().catch((failure) => failure);
    expect(error.code).toBe(code);
    expect(error.message).not.toContain('secret-key');
  });
});

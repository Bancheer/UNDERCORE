import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { closeDatabase } from '../../src/config/database.js';
import {
  ADMIN,
  createFixture,
  daysAgo,
  FACEBOOK,
  GOOGLE,
  insertCampaign,
  insertStatistics,
  signInAs,
} from '../helpers/fixture.js';

const api = signInAs(ADMIN);
const URL = '/api/v1/dashboard';
const PERIOD = { from: daysAgo(3), to: daysAgo(1) }; // three days
let small;
let big;

beforeAll(async () => {
  await createFixture();
  small = await insertCampaign({ name: 'Small', source: FACEBOOK });
  big = await insertCampaign({ name: 'Big', source: GOOGLE, country: 'DE' });
  await insertCampaign({ name: 'Never started', status: 'paused' });

  // ROI +100% on 10 dollars and -20% on 1000 dollars
  await insertStatistics(small, daysAgo(1), [1000, 100, 10, '10.10', '20.20']);
  await insertStatistics(big, daysAgo(3), [3000, 200, 10, '1000.00', '800.00']);
  // The previous period
  await insertStatistics(small, daysAgo(6), [1000, 100, 10, '100.00', '50.00']);
});
afterAll(closeDatabase);

describe('GET /dashboard/summary', () => {
  it('calculates ratios from totals, not from averages', async () => {
    const { body } = await api.get(`${URL}/summary`).query(PERIOD);

    expect(body.data.current).toEqual({
      impressions: 4000,
      clicks: 300,
      conversions: 20,
      spend: '1010.10',
      revenue: '820.20',
      profit: '-189.90',
      roi: -18.8, // the average of +100% and -20% would be +40%
      roas: 0.81,
      conversionRate: 6.67,
      ctr: 7.5,
      cpa: '50.51',
      cpc: '3.37',
    });
    expect(body.data.activeCampaigns).toBe(2);
  });

  it('compares with the previous period of the same length', async () => {
    const { body } = await api.get(`${URL}/summary`).query(PERIOD);

    expect(body.data.previousRange).toEqual({ from: daysAgo(6), to: daysAgo(4) });
    expect(body.data.changes).toMatchObject({
      spend: 910.1,
      clicks: 200,
      profit: -279.8, // from -50.00 to -189.90
      roi: 31.2, // points: from -50 to -18.8
    });
  });

  it('does not compare with days before the first record', async () => {
    const { body } = await api
      .get(`${URL}/summary`)
      .query({ from: daysAgo(5), to: daysAgo(1) });

    expect(body.data.changes).toBeNull();
  });

  it.each([
    [{ from: daysAgo(1) }, 'to'],
    [{ to: daysAgo(1) }, 'from'],
    [{ from: daysAgo(1), to: daysAgo(2) }, 'from'],
    [{ from: daysAgo(400), to: daysAgo(1) }, 'to'],
  ])('refuses the period %o', async (query, field) => {
    const { body } = await api.get(`${URL}/summary`).query(query).expect(422);
    expect(body.error.details[0].field).toBe(field);
  });

  it('applies filters to every part of the answer', async () => {
    const { body } = await api.get(`${URL}/summary`).query({ ...PERIOD, country: 'DE' });

    expect(body.data.current.spend).toBe('1000.00');
    expect(body.data.changes.spend).toBeNull(); // the previous spend is zero
    expect(body.data.activeCampaigns).toBe(1);
  });
});

describe('GET /dashboard/chart', () => {
  it('returns every day, also without statistics', async () => {
    const { body } = await api.get(`${URL}/chart`).query(PERIOD);

    expect(body.data.map((day) => [day.date, day.spend, day.roi])).toEqual([
      [daysAgo(3), '1000.00', -20],
      [daysAgo(2), '0.00', null],
      [daysAgo(1), '10.10', 100],
    ]);
  });

  it('returns nothing for an empty period', async () => {
    const day = daysAgo(2);
    const { body } = await api.get(`${URL}/chart`).query({ from: day, to: day });

    expect(body.data).toEqual([]);
  });

  it('can show one campaign', async () => {
    const { body } = await api
      .get(`${URL}/chart`)
      .query({ ...PERIOD, campaignId: small });

    expect(body.data.map((day) => day.spend)).toEqual(['0.00', '0.00', '10.10']);
  });
});

describe('GET /dashboard/sources', () => {
  it('returns the share of every source, biggest first', async () => {
    const { body } = await api.get(`${URL}/sources`).query(PERIOD);

    expect(body.data).toMatchObject([
      { id: GOOGLE, name: 'Google Ads', spendShare: 99, roi: -20 },
      { id: FACEBOOK, name: 'Facebook Ads', spendShare: 1, roi: 100 },
    ]);
  });
});

describe('GET /dashboard/top-campaigns', () => {
  it.each([
    ['desc', ['Small', 'Big']],
    ['asc', ['Big', 'Small']],
  ])('order %s leaves out campaigns without statistics', async (order, names) => {
    const { body } = await api.get(`${URL}/top-campaigns`).query({ ...PERIOD, order });
    expect(body.data.map((campaign) => campaign.name)).toEqual(names);
  });

  it('respects the limit', async () => {
    const { body } = await api.get(`${URL}/top-campaigns`).query({ ...PERIOD, limit: 1 });
    expect(body.data).toHaveLength(1);
  });
});

describe('GET /traffic-sources', () => {
  it('returns all sources with their campaigns and totals', async () => {
    const { body } = await api.get('/api/v1/traffic-sources').query(PERIOD);

    expect(body.data).toMatchObject([
      { name: 'Facebook Ads', status: 'active', campaigns: 2, activeCampaigns: 1 },
      { name: 'Google Ads', campaigns: 1, spend: '1000.00', roi: -20 },
      { name: 'Old Ads', status: 'archived', campaigns: 0, spend: '0.00', roi: null },
    ]);
  });
});

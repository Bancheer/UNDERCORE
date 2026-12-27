import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { closeDatabase } from '../../src/config/database.js';
import { REPORT_GROUPS } from '../../src/repositories/reportRepository.js';
import {
  ADMIN,
  BUYER,
  createFixture,
  daysAgo,
  FACEBOOK,
  GOOGLE,
  insertCampaign,
  insertStatistics,
  OTHER_BUYER,
  signInAs,
} from '../helpers/fixture.js';

const api = signInAs(ADMIN);
const URL = '/api/v1/reports';
const PERIOD = { from: daysAgo(4), to: daysAgo(1) }; // four days

const toCents = (money) => Math.round(Number(money) * 100);
const sumCents = (rows, key) => rows.reduce((sum, row) => sum + toCents(row[key]), 0);
const getReport = async (query, client = api) =>
  (await client.get(URL).query({ ...PERIOD, ...query })).body.data;

beforeAll(async () => {
  await createFixture();
  const fields = { source: FACEBOOK, country: 'US' };
  const first = await insertCampaign({ ...fields, name: 'First' });
  const second = await insertCampaign({
    ...fields,
    name: '=Second, "B"',
    status: 'paused',
  });
  const third = await insertCampaign({
    name: 'Third',
    source: GOOGLE,
    buyer: OTHER_BUYER,
    country: 'DE',
    vertical: 'Finance',
  });

  await insertStatistics(first, daysAgo(1), [1000, 100, 10, '10.10', '20.20']);
  await insertStatistics(first, daysAgo(2), [1000, 100, 10, '20.20', '10.10']);
  await insertStatistics(second, daysAgo(2), [1000, 100, 0, '50.00', '0.00']);
  await insertStatistics(third, daysAgo(4), [3000, 200, 10, '100.00', '150.00']);
  // The previous period
  await insertStatistics(first, daysAgo(8), [1000, 100, 10, '20.00', '10.00']);
});
afterAll(closeDatabase);

describe('GET /reports', () => {
  it('filters by the status of campaigns, also in the totals', async () => {
    const { rows, totals } = await getReport({ status: 'paused' });

    expect(rows).toMatchObject([{ name: '=Second, "B"', spend: '50.00' }]);
    expect(totals).toMatchObject({ campaigns: 1, spend: '50.00' });
  });

  it.each(REPORT_GROUPS)(
    'adds up to the dashboard when grouped by %s',
    async (groupBy) => {
      const { rows, totals } = await getReport({ groupBy });
      const summary = await api.get('/api/v1/dashboard/summary').query(PERIOD);

      expect(totals).toMatchObject(summary.body.data.current);
      for (const key of ['spend', 'revenue', 'profit']) {
        expect(sumCents(rows, key)).toBe(toCents(totals[key]));
      }
      expect(totals.campaigns).toBe(3);
    },
  );

  it('groups and compares with the previous period', async () => {
    const { rows, totals, previousRange } = await getReport({ groupBy: 'source' });

    expect(previousRange).toEqual({ from: daysAgo(8), to: daysAgo(5) });
    expect(rows).toMatchObject([
      // There was no Google Ads before, so there is nothing to compare with
      {
        id: GOOGLE,
        name: 'Google Ads',
        campaigns: 1,
        profit: '50.00',
        spendChange: null,
      },
      { id: FACEBOOK, campaigns: 2, spend: '80.30', roi: -62.27, spendChange: 301.5 },
    ]);
    // From -10.00 to 0.00
    expect(totals).toMatchObject({ profit: '0.00', profitChange: 100 });
  });

  it('does not compare days and weeks, only their total', async () => {
    const { rows, totals } = await getReport({ groupBy: 'day', sort: 'id' });

    expect(rows.map((row) => row.id)).toEqual([daysAgo(1), daysAgo(2), daysAgo(4)]);
    expect(rows.every((row) => row.spendChange === null)).toBe(true);
    expect(totals.spendChange).toBe(801.5);
  });

  it('starts a week on Monday', async () => {
    const weeks = await getReport({ groupBy: 'week' });
    const weekdays = await getReport({ groupBy: 'weekday', sort: 'id', order: 'asc' });

    expect(weeks.rows.every((row) => new Date(row.id).getUTCDay() === 1)).toBe(true);
    for (const { id, name } of weekdays.rows) {
      expect(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][id - 1]).toBe(name);
    }
  });

  it('sorts by a change and keeps rows without it at the end', async () => {
    for (const order of ['asc', 'desc']) {
      const { rows } = await getReport({ groupBy: 'source', sort: 'spendChange', order });
      expect(rows.at(-1).id).toBe(GOOGLE);
    }
  });

  it('applies filters to rows and to the total', async () => {
    const { rows, totals } = await getReport({ groupBy: 'campaign', country: 'DE' });
    expect(rows.map((row) => row.name)).toEqual(['Third']);
    expect(totals.spend).toBe('100.00');
  });

  it('gives a media buyer only their own numbers', async () => {
    const { rows, totals } = await getReport({ groupBy: 'buyer' }, signInAs(BUYER));
    expect(rows.map((row) => row.name)).toEqual(['Ben Buyer']);
    expect(totals).toMatchObject({ campaigns: 2, spend: '80.30' });
  });

  it.each([{ groupBy: 'password' }, { sort: 'c.id; DROP TABLE users' }])(
    'refuses %o',
    async (query) => {
      await api.get(URL).query(query).expect(422);
    },
  );

  it('returns no rows and empty totals for a period without data', async () => {
    const day = daysAgo(3);
    const { rows, totals } = await getReport({ from: day, to: day });
    expect(rows).toEqual([]);
    expect(totals).toMatchObject({ campaigns: 0, spend: '0.00', roi: null });
  });
});

describe('GET /reports/export', () => {
  it('saves the chosen columns, the total and harmless text', async () => {
    const response = await api
      .get(`${URL}/export`)
      .query({ ...PERIOD, columns: 'spend,roi', sort: 'spend' });

    expect(response.headers['content-type']).toContain('text/csv');
    expect(response.headers['content-disposition']).toContain(
      `undercore-campaign_${PERIOD.from}_${PERIOD.to}.csv`,
    );
    expect(response.text.replace('\uFEFF', '').split('\r\n')).toEqual([
      'Name,Spend,"ROI, %"',
      'Third,100.00,50',
      `"'=Second, ""B""",50.00,-100`,
      'First,30.30,0',
      'Total,180.30,0',
    ]);
  });

  it('refuses an unknown column', async () => {
    await api.get(`${URL}/export`).query({ columns: 'spend,secret' }).expect(422);
  });
});

describe('GET /campaigns/export', () => {
  it('saves all campaigns that match the filters', async () => {
    const response = await api
      .get('/api/v1/campaigns/export')
      .query({ ...PERIOD, country: 'US', sort: 'spend' });
    const lines = response.text.split('\r\n');

    expect(lines).toHaveLength(3);
    expect(lines[0]).toContain('ID,Campaign,Status');
    expect(lines[1]).toContain('CMP-00002');
  });

  it('gives a media buyer only their own campaigns', async () => {
    const response = await signInAs(OTHER_BUYER).get('/api/v1/campaigns/export');
    expect(response.text).toContain('Third');
    expect(response.text).not.toContain('First');
  });
});

describe('GET /dashboard/trend', () => {
  it('puts every day next to the same day of the previous period', async () => {
    const { body } = await api.get('/api/v1/dashboard/trend').query(PERIOD);

    expect(body.data.previousRange).toEqual({ from: daysAgo(8), to: daysAgo(5) });
    expect(body.data.days).toHaveLength(4);
    expect(body.data.days[0]).toMatchObject({
      date: daysAgo(4),
      current: { spend: '100.00' },
      previous: { date: daysAgo(8), spend: '20.00' },
    });
  });

  it('has nothing to compare with before the first record', async () => {
    const { body } = await api
      .get('/api/v1/dashboard/trend')
      .query({ from: daysAgo(8), to: daysAgo(1) });

    expect(body.data.previousRange).toBeNull();
    expect(body.data.days.every((day) => day.previous === null)).toBe(true);
  });
});

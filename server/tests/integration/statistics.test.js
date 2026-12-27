import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { closeDatabase, pool } from '../../src/config/database.js';
import {
  ADMIN,
  createFixture,
  daysAgo,
  insertCampaign,
  insertStatistics,
  readActivity,
  signInAs,
  today,
} from '../helpers/fixture.js';

const api = signInAs(ADMIN);
const DAY = daysAgo(1);
const INPUT = {
  date: DAY,
  impressions: 1000,
  clicks: 300,
  conversions: 7,
  spend: '70.10',
  revenue: '140.20',
};
let campaignId;
let url;

beforeEach(async () => {
  await createFixture();
  campaignId = await insertCampaign();
  url = `/api/v1/campaigns/${campaignId}/statistics`;
});
afterAll(closeDatabase);

describe('POST /campaigns/:id/statistics', () => {
  it('saves a manual day with calculated metrics', async () => {
    const response = await api.post(url).send(INPUT);

    expect(response.status).toBe(201);
    expect(response.body.data).toEqual({
      ...INPUT,
      id: 1,
      campaignId,
      dataSource: 'manual',
      profit: '70.10',
      roi: 100,
      roas: 2,
      conversionRate: 2.33, // 7 / 300: whole numbers must not give 0
      ctr: 30,
      cpa: '10.01',
      cpc: '0.23',
    });
    expect(await readActivity()).toMatchObject([
      { action: 'added statistics', details: { date: DAY } },
    ]);
  });

  it('replaces an imported day instead of adding to it', async () => {
    await insertStatistics(campaignId, DAY, [9, 9, 9, '999', '999']);
    await api.post(url).send(INPUT);
    const { body } = await api.get(url);

    expect(body.data).toHaveLength(1);
    expect(body.data[0]).toMatchObject({ dataSource: 'manual', spend: '70.10' });
  });

  it('accepts only one of two simultaneous requests for the same day', async () => {
    const responses = await Promise.all([
      api.post(url).send(INPUT),
      api.post(url).send({ ...INPUT, spend: '1' }),
    ]);

    expect(responses.map((response) => response.status).sort()).toEqual([201, 409]);
    expect(await readActivity()).toHaveLength(1);
  });

  it.each([
    [{ date: daysAgo(-1) }, 'date'],
    [{ date: daysAgo(90) }, 'date'],
    [{ clicks: 1001 }, 'clicks'],
    [{ conversions: 301 }, 'conversions'],
    [{ clicks: -1 }, 'clicks'],
    [{ clicks: 1.5 }, 'clicks'],
    [{ spend: '-5' }, 'spend'],
    [{ spend: 'NaN' }, 'spend'],
  ])('refuses %o', async (fields, field) => {
    const response = await api.post(url).send({ ...INPUT, ...fields });

    expect(response.status).toBe(422);
    expect(response.body.error.details[0].field).toBe(field);
  });

  it('accepts the first and the last allowed day', async () => {
    const responses = [
      await api.post(url).send({ ...INPUT, date: daysAgo(89) }),
      await api.post(url).send({ ...INPUT, date: today }),
    ];
    expect(responses.map((response) => response.status)).toEqual([201, 201]);
  });

  it('answers 404 for an unknown campaign', async () => {
    const response = await api.post('/api/v1/campaigns/999/statistics').send(INPUT);
    expect(response.status).toBe(404);
  });
});

describe('PATCH /statistics/:id', () => {
  it('changes only the given numbers', async () => {
    const id = await insertStatistics(campaignId, DAY, [100, 10, 1, '5', '6'], 'manual');
    const response = await api.patch(`/api/v1/statistics/${id}`).send({ revenue: '20' });

    expect(response.body.data).toMatchObject({
      spend: '5.00',
      profit: '15.00',
      roi: 300,
    });
    expect(await readActivity()).toMatchObject([{ action: 'edited statistics' }]);
  });

  it('does not write to the log when the numbers stay the same', async () => {
    const id = await insertStatistics(campaignId, DAY, [100, 10, 1, '5', '6'], 'manual');
    await api.patch(`/api/v1/statistics/${id}`).send({ spend: '5', clicks: 10 });

    expect(await readActivity()).toEqual([]);
  });

  it('checks the new number together with the stored ones', async () => {
    const id = await insertStatistics(campaignId, DAY, [100, 10, 1, '5', '6'], 'manual');
    const response = await api.patch(`/api/v1/statistics/${id}`).send({ clicks: 101 });

    expect(response.status).toBe(422);
  });

  it('refuses imported and unknown records', async () => {
    const id = await insertStatistics(campaignId, DAY, [100, 10, 1, '5', '6']);
    const send = (recordId) =>
      api.patch(`/api/v1/statistics/${recordId}`).send({ clicks: 11 });

    expect((await send(id)).status).toBe(409);
    expect((await send(999)).status).toBe(404);
  });
});

describe('reading statistics', () => {
  beforeEach(async () => {
    const other = await insertCampaign();
    await insertStatistics(campaignId, daysAgo(2), [10, 5, 1, '1', '2']);
    await insertStatistics(campaignId, DAY, [10, 5, 1, '1', '2'], 'manual');
    await insertStatistics(other, DAY, [10, 5, 1, '1', '2']);
    await insertStatistics(other, daysAgo(40), [10, 5, 1, '1', '2']);
  });

  it('returns the days of one campaign, newest first', async () => {
    const { body } = await api.get(url);
    expect(body.data.map((row) => row.date)).toEqual([DAY, daysAgo(2)]);
  });

  it('tells an unknown campaign from a campaign without statistics', async () => {
    const empty = await insertCampaign();

    expect((await api.get(`/api/v1/campaigns/${empty}/statistics`)).body.data).toEqual(
      [],
    );
    expect((await api.get('/api/v1/campaigns/999/statistics')).status).toBe(404);
  });

  it.each([
    [{}, 3],
    [{ campaignId: 1 }, 2],
    [{ dataSource: 'manual' }, 1],
    [{ from: daysAgo(60), to: today }, 4],
  ])('finds records of all campaigns by %o', async (query, total) => {
    const { body } = await api.get('/api/v1/statistics').query({ ...query, limit: 1 });

    expect(body.data).toHaveLength(1);
    expect(body.meta).toEqual({ page: 1, limit: 1, total });
  });
});

describe('failure in the middle of a change', () => {
  it('does not save statistics without a record in the log', async () => {
    await pool.query('ALTER TABLE activity_logs ADD CONSTRAINT broken CHECK (false)');
    const response = await api.post(url).send(INPUT);

    expect(response.status).toBe(500);
    expect(response.body.error).toEqual({
      code: 'INTERNAL_ERROR',
      message: 'An unexpected error occurred',
    });
    expect((await api.get(url)).body.data).toEqual([]);
  });
});

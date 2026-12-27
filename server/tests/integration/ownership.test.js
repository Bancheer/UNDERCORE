import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { closeDatabase, pool } from '../../src/config/database.js';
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

const buyer = signInAs(BUYER);
const URL = '/api/v1/campaigns';
const DAY = daysAgo(1);
const PERIOD = { from: DAY, to: DAY };
let own;
let foreign;
let foreignDay;

beforeEach(async () => {
  await createFixture();
  own = await insertCampaign({ name: 'Own', source: FACEBOOK });
  foreign = await insertCampaign({ name: 'Foreign', source: GOOGLE, buyer: OTHER_BUYER });
  await insertStatistics(own, DAY, [1000, 100, 10, '10.00', '20.00']);
  foreignDay = await insertStatistics(
    foreign,
    DAY,
    [1000, 100, 10, '700.00', '900.00'],
    'manual',
  );
});
afterAll(closeDatabase);

describe('a media buyer reads only their own data', () => {
  it('in the list and its counters', async () => {
    const { body } = await buyer.get(URL);

    expect(body.data.map((campaign) => campaign.name)).toEqual(['Own']);
    expect(body.meta).toMatchObject({ total: 1, statusCounts: { all: 1, active: 1 } });
  });

  it.each([{ userId: OTHER_BUYER }, { search: 'Foreign' }, { sourceId: GOOGLE }])(
    'even when asking for %o',
    async (query) => {
      expect((await buyer.get(URL).query(query)).body.data).toEqual([]);
    },
  );

  it('and cannot send the internal filter', async () => {
    await buyer.get(URL).query({ ownerId: OTHER_BUYER }).expect(422);
  });

  it('on the dashboard', async () => {
    const get = async (path) =>
      (await buyer.get(`/api/v1/dashboard/${path}`).query(PERIOD)).body.data;

    const summary = await get('summary');
    expect(summary.current.spend).toBe('10.00');
    expect(summary.activeCampaigns).toBe(1);
    expect((await get('chart')).map((day) => day.spend)).toEqual(['10.00']);
    expect((await get('sources')).map((source) => source.id)).toEqual([FACEBOOK]);
    expect((await get('top-campaigns')).map((item) => item.name)).toEqual(['Own']);
  });

  it('in statistics', async () => {
    const { body } = await buyer.get('/api/v1/statistics').query(PERIOD);

    expect(body.data.map((row) => row.campaignId)).toEqual([own]);
    expect(body.meta.total).toBe(1);
  });

  it('in traffic sources, where names are visible and numbers are not', async () => {
    const { body } = await buyer.get('/api/v1/traffic-sources').query(PERIOD);

    expect(body.data).toMatchObject([
      { name: 'Facebook Ads', campaigns: 1, spend: '10.00' },
      { name: 'Google Ads', campaigns: 0, activeCampaigns: 0, spend: '0.00' },
      { name: 'Old Ads' },
    ]);
  });
});

describe('a campaign of somebody else looks as if it did not exist', () => {
  const STATISTICS = {
    date: daysAgo(2),
    impressions: 10,
    clicks: 5,
    conversions: 1,
    spend: '1.00',
    revenue: '2.00',
  };

  it.each([
    ['get', '', undefined],
    ['patch', '', { name: 'Stolen' }],
    ['delete', '', undefined],
    ['post', '/restore', undefined],
    ['post', '/duplicate', undefined],
    ['get', '/statistics', undefined],
    ['post', '/statistics', STATISTICS],
    ['get', '/notes', undefined],
    ['post', '/notes', { body: 'Hello' }],
  ])('%s /campaigns/:id%s', async (method, path, body) => {
    const response = await buyer[method](`${URL}/${foreign}${path}`).send(body);
    const missing = await buyer[method](`${URL}/9999${path}`).send(body);

    expect(response.status).toBe(404);
    expect(response.body).toEqual(missing.body);
  });

  it('PATCH /statistics/:id', async () => {
    const send = (id) => buyer.patch(`/api/v1/statistics/${id}`).send({ spend: '0.00' });
    const response = await send(foreignDay);

    expect(response.status).toBe(404);
    expect(response.body).toEqual((await send(9999)).body);
  });

  it('bulk archive changes nothing, not even the own campaign', async () => {
    await buyer
      .post(`${URL}/bulk-archive`)
      .send({ ids: [own, foreign] })
      .expect(404);

    const { rows } = await pool.query(
      `SELECT COUNT(*) AS count FROM campaigns WHERE status = 'archived'`,
    );
    expect(rows[0].count).toBe(0);
  });
});

describe('assigning campaigns', () => {
  const INPUT = {
    name: 'New one',
    trafficSourceId: FACEBOOK,
    countryCode: 'US',
    vertical: 'Travel',
    dailyBudget: '10.00',
  };

  it('a media buyer creates and edits campaigns for themselves', async () => {
    const created = await buyer.post(URL).send(INPUT);
    expect(created.status).toBe(201);
    expect(created.body.data.assignedUser.id).toBe(BUYER);

    const edited = await buyer
      .patch(`${URL}/${own}`)
      .send({ dailyBudget: '55.00', assignedUserId: BUYER });
    expect(edited.body.data.dailyBudget).toBe('55.00');
  });

  it('a media buyer cannot give a campaign to somebody else', async () => {
    const target = { assignedUserId: OTHER_BUYER };

    await buyer
      .post(URL)
      .send({ ...INPUT, ...target })
      .expect(403);
    await buyer.patch(`${URL}/${own}`).send(target).expect(403);
  });

  it('an administrator moves a campaign, and access moves with it', async () => {
    const admin = signInAs(ADMIN);
    await admin.post(URL).send(INPUT).expect(422); // whose campaign is it?
    await admin.patch(`${URL}/${foreign}`).send({ assignedUserId: BUYER }).expect(200);

    await buyer.get(`${URL}/${foreign}`).expect(200);
    await signInAs(OTHER_BUYER).get(`${URL}/${foreign}`).expect(404);
  });
});

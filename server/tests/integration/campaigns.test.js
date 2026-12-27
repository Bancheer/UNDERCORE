import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { closeDatabase, pool } from '../../src/config/database.js';
import {
  ADMIN,
  ARCHIVED_SOURCE,
  BUYER,
  createFixture,
  daysAgo,
  FACEBOOK,
  GOOGLE,
  INACTIVE_BUYER,
  insertCampaign,
  insertStatistics,
  OTHER_BUYER,
  readActivity,
} from '../helpers/fixture.js';

const api = request(createApp());
const URL = '/api/v1/campaigns';
const INPUT = {
  name: 'Solar Quote / DE',
  trafficSourceId: GOOGLE,
  assignedUserId: BUYER,
  countryCode: 'DE',
  vertical: 'Home services',
  dailyBudget: '150.5',
};

beforeEach(createFixture);
afterAll(closeDatabase);

const getNames = (response) => response.body.data.map((campaign) => campaign.name);
const getFields = (response) => response.body.error.details.map((item) => item.field);

describe('GET /campaigns', () => {
  beforeEach(async () => {
    // ROI: +100%, -50%, and no statistics at all
    const winner = await insertCampaign({ name: 'Winner', source: GOOGLE });
    const loser = await insertCampaign({ name: 'Loser 50%', country: 'DE' });
    await insertCampaign({ name: 'Empty', status: 'draft', buyer: OTHER_BUYER });
    await insertStatistics(winner, daysAgo(1), [1000, 100, 10, '9.00', '18.00']);
    await insertStatistics(loser, daysAgo(1), [1000, 100, 4, '100.00', '50.00']);
  });

  it('returns campaigns with names, statistics and counters', async () => {
    const response = await api.get(URL);

    expect(response.status).toBe(200);
    expect(response.body.data[0]).toEqual({
      id: 2,
      name: 'Loser 50%',
      status: 'active',
      trafficSource: { id: FACEBOOK, name: 'Facebook Ads' },
      assignedUser: { id: BUYER, name: 'Ben Buyer' },
      countryCode: 'DE',
      vertical: 'Travel',
      dailyBudget: '100.00',
      createdAt: expect.any(String),
      impressions: 1000,
      clicks: 100,
      conversions: 4,
      spend: '100.00',
      revenue: '50.00',
      profit: '-50.00',
      roi: -50,
      roas: 0.5,
      conversionRate: 4,
      ctr: 10,
      cpa: '25.00',
      cpc: '1.00',
    });
    expect(response.body.meta).toEqual({
      page: 1,
      limit: 20,
      total: 3,
      statusCounts: { all: 3, active: 2, draft: 1 },
    });
  });

  it('returns null instead of dividing by zero', async () => {
    const response = await api.get(URL).query({ search: 'empty' });

    expect(response.body.data[0]).toMatchObject({
      spend: '0.00',
      profit: '0.00',
      roi: null,
      roas: null,
      conversionRate: null,
      ctr: null,
      cpa: null,
      cpc: null,
    });
  });

  it.each([
    [{ sourceId: GOOGLE }, ['Winner']],
    [{ userId: OTHER_BUYER }, ['Empty']],
    [{ country: 'DE' }, ['Loser 50%']],
    [{ vertical: 'Finance' }, []],
    [{ performance: 'high' }, ['Winner']],
    [{ performance: 'low' }, ['Loser 50%']],
    [{ search: 'WIN' }, ['Winner']],
    [{ search: 'cmp-00003' }, ['Empty']],
    [{ search: '%' }, ['Loser 50%']],
    [{ search: "' OR 1=1 --" }, []],
  ])('filters by %o', async (query, names) => {
    expect(getNames(await api.get(URL).query(query))).toEqual(names);
  });

  it('keeps the numbers of other statuses when one status is chosen', async () => {
    const { body } = await api.get(URL).query({ status: 'draft' });

    expect(body.data).toHaveLength(1);
    expect(body.meta).toMatchObject({ total: 1, statusCounts: { all: 3, active: 2 } });
  });

  it.each([
    ['spend', 'desc', ['Loser 50%', 'Winner', 'Empty']], // 100 > 9, not "9" > "100"
    ['roi', 'desc', ['Winner', 'Loser 50%', 'Empty']],
    ['roi', 'asc', ['Loser 50%', 'Winner', 'Empty']], // no value is last in both orders
    ['name', 'asc', ['Empty', 'Loser 50%', 'Winner']],
  ])('sorts by %s %s', async (sort, order, names) => {
    expect(getNames(await api.get(URL).query({ sort, order }))).toEqual(names);
  });

  it('counts only the chosen period', async () => {
    const day = daysAgo(3);
    const { body } = await api.get(URL).query({ from: day, to: day });

    expect(body.data.map((campaign) => campaign.spend)).toEqual(['0.00', '0.00', '0.00']);
  });

  it('cuts the list into pages without losing or repeating rows', async () => {
    const query = { sort: 'vertical', limit: 2 }; // the same value in all rows
    const first = await api.get(URL).query({ ...query, page: 1 });
    const second = await api.get(URL).query({ ...query, page: 2 });
    const third = await api.get(URL).query({ ...query, page: 3 });

    expect([...getNames(first), ...getNames(second)].sort()).toEqual([
      'Empty',
      'Loser 50%',
      'Winner',
    ]);
    expect(third.body).toMatchObject({ data: [], meta: { page: 3, total: 3 } });
  });

  it.each([
    [{ stauts: 'active' }, 'query'],
    [{ sort: 'password_hash' }, 'sort'],
    [{ sort: 'constructor' }, 'sort'],
    [{ limit: 101 }, 'limit'],
    [{ page: 0 }, 'page'],
    [{ from: '2026-02-30', to: '2026-03-01' }, 'from'],
    [{ from: '2026-03-01' }, 'to'],
    [{ from: '2026-03-02', to: '2026-03-01' }, 'from'],
    [{ from: '2024-01-01', to: '2026-01-01' }, 'to'],
    [{ search: '\0' }, 'search'],
  ])('refuses the query %o', async (query, field) => {
    const response = await api.get(URL).query(query);

    expect(response.status).toBe(422);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(getFields(response)).toContain(field);
  });
});

describe('GET /campaigns/:id', () => {
  it('returns one campaign', async () => {
    const id = await insertCampaign();
    const response = await api.get(`${URL}/${id}`);

    expect(response.body.data).toMatchObject({ id, name: 'Test campaign' });
  });

  it.each([
    ['999', 404],
    ['abc', 422],
    ['0', 422],
    ['99999999999999999999', 422],
  ])('answers for id %s with %i', async (id, status) => {
    expect((await api.get(`${URL}/${id}`)).status).toBe(status);
  });
});

describe('POST /campaigns', () => {
  it('creates a draft and writes the activity log', async () => {
    const response = await api.post(URL).send(INPUT);

    expect(response.status).toBe(201);
    expect(response.body.data).toMatchObject({
      id: 1,
      name: 'Solar Quote / DE',
      status: 'draft',
      trafficSource: { id: GOOGLE },
      dailyBudget: '150.50',
    });
    expect(await readActivity()).toEqual([
      {
        user_id: ADMIN,
        action: 'created',
        entity_id: 1,
        entity_name: 'Solar Quote / DE',
        details: {},
      },
    ]);
  });

  it('reports all incorrect fields at once', async () => {
    const response = await api.post(URL).send({ name: ' a ', dailyBudget: 150 });

    expect(response.status).toBe(422);
    expect(getFields(response).sort()).toEqual([
      'assignedUserId',
      'countryCode',
      'dailyBudget',
      'name',
      'trafficSourceId',
      'vertical',
    ]);
  });

  it.each([
    [{ dailyBudget: '0.00' }, 'dailyBudget'],
    [{ dailyBudget: '1000000.01' }, 'dailyBudget'],
    [{ dailyBudget: '10.123' }, 'dailyBudget'],
    [{ status: 'archived' }, 'status'],
    [{ id: 5 }, 'body'],
    [{ trafficSourceId: 99 }, 'trafficSourceId'],
    [{ trafficSourceId: ARCHIVED_SOURCE }, 'trafficSourceId'],
    [{ assignedUserId: 99 }, 'assignedUserId'],
    [{ assignedUserId: INACTIVE_BUYER }, 'assignedUserId'],
    [{ assignedUserId: ADMIN }, 'assignedUserId'],
  ])('refuses %o and saves nothing', async (fields, field) => {
    const response = await api.post(URL).send({ ...INPUT, ...fields });

    expect(response.status).toBe(422);
    expect(getFields(response)).toEqual([field]);
    const { rows } = await pool.query('SELECT id FROM campaigns');
    expect(rows).toEqual([]);
  });

  it('stores SQL in a name as plain text', async () => {
    const name = `'); DROP TABLE campaigns; --`;
    const response = await api.post(URL).send({ ...INPUT, name });

    expect(response.body.data.name).toBe(name);
  });
});

describe('PATCH /campaigns/:id', () => {
  it('changes only the given fields', async () => {
    const id = await insertCampaign();
    const response = await api.patch(`${URL}/${id}`).send({ dailyBudget: '250' });

    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({
      name: 'Test campaign',
      dailyBudget: '250.00',
    });
    expect(await readActivity()).toMatchObject([
      { action: 'updated', details: { fields: ['dailyBudget'] } },
    ]);
  });

  it('logs a new status separately and ignores equal values', async () => {
    const id = await insertCampaign();
    await api.patch(`${URL}/${id}`).send({ status: 'paused', dailyBudget: '100' });
    await api.patch(`${URL}/${id}`).send({ status: 'paused' });

    expect(await readActivity()).toMatchObject([
      { action: 'changed status', details: { status: 'paused' } },
    ]);
  });

  it('lets a campaign keep a deactivated buyer but not receive one', async () => {
    const kept = await insertCampaign({ buyer: INACTIVE_BUYER });
    const other = await insertCampaign();
    const body = { assignedUserId: INACTIVE_BUYER, dailyBudget: '5' };

    expect((await api.patch(`${URL}/${kept}`).send(body)).status).toBe(200);
    expect((await api.patch(`${URL}/${other}`).send(body)).status).toBe(422);
  });

  it('refuses an archived campaign, an unknown one and an empty body', async () => {
    const id = await insertCampaign({ status: 'archived' });
    const body = { name: 'New name' };

    expect((await api.patch(`${URL}/${id}`).send(body)).status).toBe(409);
    expect((await api.patch(`${URL}/999`).send(body)).status).toBe(404);
    expect((await api.patch(`${URL}/${id}`).send({})).status).toBe(422);
  });
});

describe('archive and restore', () => {
  it('archives once, however many times it is asked', async () => {
    const id = await insertCampaign();
    const first = await api.delete(`${URL}/${id}`);
    const second = await api.delete(`${URL}/${id}`);

    expect([first.status, first.text]).toEqual([204, '']);
    expect(second.status).toBe(204);
    expect(await readActivity()).toHaveLength(1);
    expect((await api.get(`${URL}/${id}`)).body.data.status).toBe('archived');
  });

  it('archives several campaigns and skips archived ones', async () => {
    const ids = [
      await insertCampaign(),
      await insertCampaign(),
      await insertCampaign({ status: 'archived' }),
    ];
    const response = await api
      .post(`${URL}/bulk-archive`)
      .send({ ids: [...ids, ids[0]] });

    expect(response.body.data).toEqual({ archived: 2 });
    expect(await readActivity()).toHaveLength(2);
  });

  it('archives nothing when one campaign is unknown', async () => {
    const id = await insertCampaign();
    const response = await api.post(`${URL}/bulk-archive`).send({ ids: [id, 999] });

    expect(response.status).toBe(404);
    expect((await api.get(`${URL}/${id}`)).body.data.status).toBe('active');
  });

  it('restores an archived campaign as paused, and only once', async () => {
    const id = await insertCampaign({ status: 'archived' });
    const first = await api.post(`${URL}/${id}/restore`);
    const second = await api.post(`${URL}/${id}/restore`);

    expect(first.body.data.status).toBe('paused');
    expect(second.status).toBe(409);
  });
});

describe('POST /campaigns/:id/duplicate', () => {
  it('creates a draft without statistics', async () => {
    const id = await insertCampaign({ name: 'N'.repeat(100) });
    await insertStatistics(id, daysAgo(1), [10, 5, 1, '9', '18']);
    const response = await api.post(`${URL}/${id}/duplicate`);

    expect(response.status).toBe(201);
    expect(response.body.data).toMatchObject({
      name: `${'N'.repeat(93)} (copy)`,
      status: 'draft',
      spend: '0.00',
    });
    expect(await readActivity()).toMatchObject([
      { action: 'created', details: { copyOf: id } },
    ]);
  });
});

describe('notes', () => {
  it('adds a note and returns the newest first', async () => {
    const id = await insertCampaign();
    const created = await api.post(`${URL}/${id}/notes`).send({ body: ' First ' });
    await api.post(`${URL}/${id}/notes`).send({ body: 'Second' });
    const list = await api.get(`${URL}/${id}/notes`);

    expect(created.status).toBe(201);
    expect(created.body.data).toMatchObject({
      body: 'First',
      author: { id: ADMIN, name: 'Ada Admin' },
    });
    expect(list.body.data.map((note) => note.body)).toEqual(['Second', 'First']);
  });

  it('refuses an empty note and an unknown campaign', async () => {
    const id = await insertCampaign();

    expect((await api.post(`${URL}/${id}/notes`).send({ body: '  ' })).status).toBe(422);
    expect((await api.post(`${URL}/999/notes`).send({ body: 'Hi' })).status).toBe(404);
    expect((await api.get(`${URL}/999/notes`)).status).toBe(404);
  });
});

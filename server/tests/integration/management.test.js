import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { closeDatabase, pool } from '../../src/config/database.js';
import {
  ADMIN,
  ARCHIVED_SOURCE,
  BUYER,
  createFixture,
  FACEBOOK,
  insertCampaign,
  OTHER_BUYER,
  readActivity,
  signInAs,
} from '../helpers/fixture.js';

const admin = signInAs(ADMIN);
const buyer = signInAs(BUYER);

beforeEach(createFixture);
afterAll(closeDatabase);

describe('traffic sources', () => {
  const URL = '/api/v1/traffic-sources';

  it('creates, renames, archives and restores, each with a record', async () => {
    const created = await admin.post(URL).send({ name: '  Bing Ads ' }).expect(201);
    const { id } = created.body.data;
    expect(created.body.data).toEqual({ id, name: 'Bing Ads', status: 'active' });

    await admin.patch(`${URL}/${id}`).send({ name: 'Microsoft Ads' }).expect(200);
    await admin.delete(`${URL}/${id}`).expect(204);
    await admin.delete(`${URL}/${id}`).expect(204); // nothing changed, no record
    const restored = await admin.post(`${URL}/${id}/restore`).expect(200);

    expect(restored.body.data).toEqual({ id, name: 'Microsoft Ads', status: 'active' });
    expect((await readActivity()).map((row) => row.action)).toEqual([
      'created',
      'updated',
      'archived',
      'restored',
    ]);
  });

  it('refuses a name that is taken, also in other letters', async () => {
    await admin.post(URL).send({ name: 'facebook ads' }).expect(409);
    await admin.patch(`${URL}/${FACEBOOK}`).send({ name: 'GOOGLE ADS' }).expect(409);
    await admin.patch(`${URL}/${FACEBOOK}`).send({ name: 'FACEBOOK Ads' }).expect(200);
    await admin.patch(`${URL}/999`).send({ name: 'Nothing' }).expect(404);
    expect(await readActivity()).toHaveLength(1);
  });

  it('lets a media buyer read but not change', async () => {
    await buyer.get(URL).expect(200);
    const responses = await Promise.all([
      buyer.post(URL).send({ name: 'Mine' }),
      buyer.patch(`${URL}/${FACEBOOK}`).send({ name: 'Mine' }),
      buyer.delete(`${URL}/${FACEBOOK}`),
      buyer.post(`${URL}/${ARCHIVED_SOURCE}/restore`),
    ]);
    expect(responses.map((response) => response.status)).toEqual([403, 403, 403, 403]);
  });
});

describe('GET /campaigns/options', () => {
  it('returns all buyers to an administrator and only themselves to a buyer', async () => {
    const all = (await admin.get('/api/v1/campaigns/options')).body.data;
    const own = (await buyer.get('/api/v1/campaigns/options')).body.data;

    expect(all.buyers.map((user) => [user.name, user.isActive])).toEqual([
      ['Ben Buyer', true],
      ['Gil Gone', false],
      ['Olga Other', true],
    ]);
    expect(own.buyers).toEqual([{ id: BUYER, name: 'Ben Buyer', isActive: true }]);
    expect(own.sources).toContainEqual({
      id: ARCHIVED_SOURCE,
      name: 'Old Ads',
      isArchived: true,
    });
  });
});

describe('GET /activity-logs', () => {
  const URL = '/api/v1/activity-logs';

  it('shows a media buyer only records about their campaigns', async () => {
    const own = await insertCampaign({ name: 'Own' });
    const foreign = await insertCampaign({ name: 'Foreign', buyer: OTHER_BUYER });
    await admin.patch(`/api/v1/campaigns/${own}`).send({ status: 'paused' });
    await admin.patch(`/api/v1/campaigns/${foreign}`).send({ status: 'paused' });
    await admin.patch(`/api/v1/users/${OTHER_BUYER}`).send({ fullName: 'Olga O' });

    const all = (await admin.get(URL)).body;
    expect(all.meta).toEqual({ page: 1, limit: 20, total: 3 });
    expect(all.data[0]).toMatchObject({ action: 'updated', entityType: 'user' });

    const { data, meta } = (await buyer.get(URL)).body;
    expect(meta.total).toBe(1);
    expect(data[0]).toMatchObject({
      action: 'changed status',
      entityName: 'Own',
      details: { status: 'paused' },
      user: { id: ADMIN, name: 'Ada Admin' },
    });
    const foreignLog = await buyer.get(URL).query({ entityId: foreign });
    expect(foreignLog.body.data).toEqual([]);
  });

  it('filters by person, type and name', async () => {
    const id = await insertCampaign({ name: 'Solar' });
    await buyer.patch(`/api/v1/campaigns/${id}`).send({ dailyBudget: '5.00' });
    await admin.patch(`/api/v1/traffic-sources/${FACEBOOK}`).send({ name: 'Meta' });

    const count = async (query) =>
      (await admin.get(URL).query(query).expect(200)).body.meta.total;
    expect(await count({ userId: BUYER })).toBe(1);
    expect(await count({ entityType: 'source' })).toBe(1);
    expect(await count({ search: 'SOL' })).toBe(1);
    expect(await count({ search: '%' })).toBe(0);
  });

  it('includes the first and the last day as a whole, in UTC', async () => {
    await pool.query(
      `INSERT INTO activity_logs (user_id, action, entity_type, entity_id, entity_name, created_at)
       SELECT $1, 'updated', 'source', 1, 'Meta', moment::timestamptz
       FROM unnest($2::text[]) AS moment`,
      [
        ADMIN,
        [
          '2026-01-09T23:59:59.999Z',
          '2026-01-10T00:00:00Z',
          '2026-01-11T23:59:59.999Z',
          '2026-01-12T00:00:00Z',
        ],
      ],
    );
    const count = async (query) => (await admin.get(URL).query(query)).body.meta.total;

    expect(await count({ from: '2026-01-10', to: '2026-01-11' })).toBe(2);
    expect(await count({ from: '2026-01-10' })).toBe(3);
    expect(await count({ to: '2026-01-11' })).toBe(3);
  });

  it.each([
    { from: '2026-02-30' },
    { from: '0000-01-01' },
    { from: '2026-01-02', to: '2026-01-01' },
  ])('refuses the period %o', async (query) => {
    await admin.get(URL).query(query).expect(422);
  });
});

describe('notifications', () => {
  const URL = '/api/v1/notifications';

  async function insertNotification(userId, type, hoursAgo) {
    const { rows } = await pool.query(
      `INSERT INTO notifications (user_id, type, title, message, value, dedupe_key, created_at)
       VALUES ($1, $2, 'Title', 'Text', -12.50, gen_random_uuid(),
               now() - make_interval(hours => $3))
       RETURNING id`,
      [userId, type, hoursAgo],
    );
    return rows[0].id;
  }

  it('returns only own notifications, newest first, with the unread number', async () => {
    const old = await insertNotification(BUYER, 'low_roi', 5);
    const recent = await insertNotification(BUYER, 'negative_profit', 1);
    await insertNotification(OTHER_BUYER, 'low_roi', 1);
    await buyer.patch(`${URL}/${old}/read`).expect(204);

    const { data, meta } = (await buyer.get(URL)).body;
    expect(data.map((item) => [item.id, item.isRead])).toEqual([
      [recent, false],
      [old, true],
    ]);
    expect(data[0].value).toBe('-12.50');
    expect(meta).toMatchObject({ total: 2, unread: 1 });

    const unread = (await buyer.get(URL).query({ state: 'unread' })).body;
    expect(unread.data.map((item) => item.id)).toEqual([recent]);
    const byType = (await buyer.get(URL).query({ type: 'low_roi' })).body;
    expect(byType.meta).toMatchObject({ total: 1, unread: 1 });
  });

  it('does not touch notifications of other people', async () => {
    const foreign = await insertNotification(OTHER_BUYER, 'low_roi', 1);
    await insertNotification(BUYER, 'low_roi', 1);

    await buyer.patch(`${URL}/${foreign}/read`).expect(404);
    const { body } = await buyer.patch(`${URL}/read-all`).expect(200);

    expect(body.data).toEqual({ updated: 1 });
    expect((await signInAs(OTHER_BUYER).get(URL)).body.meta.unread).toBe(1);
  });
});

describe('settings', () => {
  it('changes only own rules', async () => {
    const { body } = await buyer
      .patch('/api/v1/settings/alerts')
      .send({ lowRoi: false, minRoi: -5 })
      .expect(200);

    expect(body.data).toEqual({
      negativeProfit: true,
      budgetExceeded: true,
      lowRoi: false,
      syncResult: true,
      minRoi: -5,
    });
    expect((await admin.get('/api/v1/settings')).body.data.alerts.minRoi).toBe(10);
  });

  it.each([{}, { minRoi: 1000 }, { minRoi: '5' }, { theme: 'dark' }])(
    'refuses %o',
    async (body) => {
      await buyer.patch('/api/v1/settings/alerts').send(body).expect(422);
    },
  );
});

describe('integrations', () => {
  const URL = '/api/v1/integrations';
  const [MOCK, , TELEGRAM] = [1, 2, 3];

  it('is closed for media buyers', async () => {
    await buyer.get(URL).expect(403);
    await buyer.patch(`${URL}/${MOCK}`).send({ isEnabled: true }).expect(403);
  });

  it('returns the last run and the history', async () => {
    await pool.query(
      `INSERT INTO synchronization_logs
         (integration_id, trigger_type, status, records_processed, started_at, finished_at)
       VALUES (1, 'schedule', 'success', 5, now() - interval '2 hours', now()),
              (1, 'manual', 'failed', 0, now() - interval '1 hour', now())`,
    );

    const { data } = (await admin.get(URL)).body;
    expect(data.map((item) => [item.provider, item.lastSync?.status ?? null])).toEqual([
      ['mock', 'failed'],
      ['binom', null],
      ['telegram', null],
    ]);
    const logs = (await admin.get(`${URL}/${MOCK}/logs`)).body;
    expect(logs.data.map((log) => log.trigger)).toEqual(['manual', 'schedule']);
    await admin.get(`${URL}/999/logs`).expect(404);
  });

  it('changes public settings and accepts only those that fit', async () => {
    const update = (id, body) => admin.patch(`${URL}/${id}`).send(body);

    const telegram = await update(TELEGRAM, { chatId: '-100500', isEnabled: true });
    expect(telegram.body.data).toMatchObject({
      isEnabled: true,
      config: { chatId: '-100500' },
    });
    await update(MOCK, { syncIntervalMinutes: 60 }).expect(200);
    await update(MOCK, { syncIntervalMinutes: 60 }).expect(200); // no second record
    await update(MOCK, { chatId: '1' }).expect(422);
    await update(TELEGRAM, { syncIntervalMinutes: 60 }).expect(422);
    await update(TELEGRAM, { chatId: 'my chat' }).expect(422);
    await update(TELEGRAM, { botToken: 'secret' }).expect(422);

    expect((await readActivity()).map((row) => row.details.fields)).toEqual([
      ['isEnabled', 'chatId'],
      ['syncIntervalMinutes'],
    ]);
  });
});

describe('PATCH /settings/preferences', () => {
  const URL = '/api/v1/settings/preferences';
  const DEFAULTS = { theme: 'dark', timezone: 'UTC', defaultDateRange: 'last30' };
  const readProfile = async (client) => (await client.get('/api/v1/auth/me')).body.data;

  it('changes only the sent fields and only for the current user', async () => {
    const changes = { theme: 'light', timezone: 'Europe/Kyiv' };
    const { body } = await buyer.patch(URL).send(changes).expect(200);

    expect(body.data).toEqual({ ...DEFAULTS, ...changes });
    expect((await readProfile(buyer)).preferences).toEqual(body.data);
    expect((await readProfile(admin)).preferences).toEqual(DEFAULTS);
  });

  it.each([{}, { theme: 'blue' }, { timezone: 'Mars/Base' }, { userId: ADMIN }])(
    'refuses %o',
    async (body) => {
      await buyer.patch(URL).send(body).expect(422);
    },
  );
});

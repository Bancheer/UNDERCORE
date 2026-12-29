import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { rebuildDemoSchema } from '../../database/demoSchema.js';
import { createApp } from '../../src/app.js';
import {
  closeDatabase,
  DEMO_SCHEMA,
  pool,
  runInDemo,
  withTransaction,
} from '../../src/config/database.js';
import * as providers from '../../src/integrations/providers.js';
import { refreshDemo } from '../../src/services/demoService.js';
import { SESSION_COOKIE } from '../../src/utils/sessionCookie.js';
import { createSessionToken, readSessionToken } from '../../src/utils/sessionToken.js';
import {
  ADMIN,
  createFixture,
  insertCampaign,
  insertStatistics,
  signInAs,
  today,
} from '../helpers/fixture.js';

const app = createApp();
const API = '/api/v1';
const REAL_NAME = 'Real secret campaign';
let realCampaignId;

/** Every row of every real table as one text, to notice any change. */
async function readRealData() {
  const { rows: tables } = await pool.query(
    `SELECT table_name AS name FROM information_schema.tables
     WHERE table_schema = 'public' ORDER BY 1`,
  );
  const contents = await Promise.all(
    tables.map(({ name }) =>
      pool.query(`SELECT to_jsonb(t) AS row FROM public.${name} t ORDER BY 1`),
    ),
  );
  return JSON.stringify(contents.map(({ rows }) => rows));
}

async function openDemo(role = 'admin') {
  const agent = request.agent(app);
  const response = await agent.post(`${API}/auth/demo`).send({ role });
  expect(response.status).toBe(200);
  return agent;
}

beforeAll(async () => {
  await createFixture();
  realCampaignId = await insertCampaign({ name: REAL_NAME });
  await insertStatistics(realCampaignId, today, [1, 1, 1, '1.00', '1.00']);
});
afterAll(async () => {
  await pool.query(`DROP SCHEMA IF EXISTS ${DEMO_SCHEMA} CASCADE`);
  await closeDatabase();
});

describe('before the demo data exists', () => {
  it('says that the demo is not available', async () => {
    const status = await request(app).get(`${API}/auth/demo`);
    const login = await request(app).post(`${API}/auth/demo`).send({ role: 'admin' });

    expect(status.body.data).toEqual({ isAvailable: false });
    expect(login.status).toBe(404);
    expect(login.headers).not.toHaveProperty('set-cookie');
  });
});

describe('the public demo', () => {
  let realDataBefore;

  beforeAll(async () => {
    realDataBefore = await readRealData();
    await refreshDemo();
  });

  it('opens without a password for both roles', async () => {
    const status = await request(app).get(`${API}/auth/demo`);
    expect(status.body.data).toEqual({ isAvailable: true });

    for (const role of ['admin', 'media_buyer']) {
      const agent = await openDemo(role);
      const { body } = await agent.get(`${API}/auth/me`);
      expect(body.data).toMatchObject({ role, isDemo: true });
    }
  });

  it('refuses an unknown role', async () => {
    const response = await request(app).post(`${API}/auth/demo`).send({ role: 'owner' });
    expect(response.status).toBe(422);
  });

  it('shows the made-up data and nothing real', async () => {
    const agent = await openDemo();
    const paths = [
      'campaigns?limit=100',
      'campaigns/options',
      'campaigns/export',
      'campaigns/433',
      'campaigns/433/statistics',
      'campaigns/433/notes',
      'statistics',
      'dashboard/summary',
      'dashboard/chart',
      'dashboard/trend',
      'dashboard/sources',
      'dashboard/top-campaigns',
      'reports?groupBy=campaign',
      'reports/export?groupBy=buyer',
      'traffic-sources',
      'activity-logs',
      'notifications',
      'settings',
      'sync-status',
      'users',
      'users/2',
      'integrations',
      'integrations/1/logs',
    ];

    for (const path of paths) {
      const response = await agent.get(`${API}/${path}`);
      expect(response.status, path).toBe(200);
      expect(response.text, path).not.toContain(REAL_NAME);
      expect(response.text, path).not.toContain('@example.com');
    }

    const { body } = await agent.get(`${API}/campaigns`);
    expect(body.meta.total).toBe(50);
    const real = await agent.get(`${API}/campaigns/${realCampaignId}`);
    expect(real.status).toBe(404);
  });

  it('gives a media buyer only their campaigns and pages', async () => {
    const agent = await openDemo('media_buyer');
    const { body } = await agent.get(`${API}/campaigns`);

    expect(body.meta.total).toBe(10);
    expect((await agent.get(`${API}/users`)).status).toBe(403);
  });

  it.each([
    ['post', 'campaigns'],
    ['patch', 'campaigns/433'],
    ['delete', 'campaigns/433'],
    ['post', 'campaigns/bulk-archive'],
    ['post', 'campaigns/433/notes'],
    ['patch', 'statistics/1'],
    ['post', 'traffic-sources'],
    ['post', 'users'],
    ['patch', 'users/1'],
    ['patch', 'auth/me'],
    ['patch', 'auth/password'],
    ['patch', 'settings/preferences'],
    ['patch', 'notifications/read-all'],
    ['post', 'integrations/1/sync'],
    ['post', 'integrations/1/test'],
  ])('refuses %s /%s', async (method, path) => {
    const agent = await openDemo();
    const response = await agent[method](`${API}/${path}`).send({});

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('DEMO_READ_ONLY');
  });

  it('never asks a real provider for its campaigns', async () => {
    const getProvider = vi.spyOn(providers, 'getProvider');
    const agent = await openDemo();
    const response = await agent.get(`${API}/integrations/1/campaigns`);

    expect(response.body.error.code).toBe('DEMO_READ_ONLY');
    expect(getProvider).not.toHaveBeenCalled();
  });

  it('is read only for PostgreSQL too, whatever the code does', async () => {
    const update = `UPDATE users SET full_name = 'Changed'`;
    const readOnly = { code: '25006' };

    await expect(runInDemo(() => pool.query(update))).rejects.toMatchObject(readOnly);
    await expect(
      runInDemo(() => withTransaction((client) => client.query(update))),
    ).rejects.toMatchObject(readOnly);
  });

  it('does not let a demo session become a real one', async () => {
    const token = createSessionToken({ id: ADMIN, tokenVersion: 1 }, { isDemo: true });
    expect(readSessionToken(token).isDemo).toBe(true);

    const response = await request(app)
      .get(`${API}/users`)
      .set('Cookie', `${SESSION_COOKIE}=${token}`);
    expect(response.text).not.toContain('admin@example.com');
    expect(response.text).toContain('demo@undercore.example');
  });

  it('keeps real and demo requests apart when they run together', async () => {
    const demo = await openDemo();
    const real = signInAs(ADMIN);
    const responses = await Promise.all(
      Array.from({ length: 30 }, (_, index) =>
        (index % 2 ? demo : real).get(`${API}/campaigns`),
      ),
    );
    expect(responses.map(({ body }) => body.meta.total)).toEqual(
      Array.from({ length: 30 }, (_, index) => (index % 2 ? 50 : 1)),
    );
  });

  it('does not accept the known demo password on the real login form', async () => {
    const response = await request(app)
      .post(`${API}/auth/login`)
      .send({ email: 'demo@undercore.example', password: 'underdemo' });
    expect(response.status).toBe(401);
  });

  it('keeps open sessions after the data is built again', async () => {
    const agent = await openDemo();
    await Promise.all([rebuildDemoSchema(), rebuildDemoSchema()]);
    expect((await agent.get(`${API}/dashboard/summary`)).status).toBe(200);
  });

  it('ends with signing out', async () => {
    const agent = await openDemo();
    await agent.post(`${API}/auth/logout`).expect(204);
    expect((await agent.get(`${API}/auth/me`)).status).toBe(401);
  });

  it('leaves every real table exactly as it was', async () => {
    expect(await readRealData()).toBe(realDataBefore);
  });
});

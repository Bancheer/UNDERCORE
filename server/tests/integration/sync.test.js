import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createMockApi } from '../../../mock-api/src/app.js';
import { getStatistics } from '../../../mock-api/src/data.js';
import { closeDatabase, pool } from '../../src/config/database.js';
import { env } from '../../src/config/env.js';
import { getSyncRange } from '../../src/services/syncService.js';
import {
  ADMIN,
  BUYER,
  createFixture,
  daysAgo,
  insertCampaign,
  insertStatistics,
  readActivity,
  signInAs,
  today,
} from '../helpers/fixture.js';

const URL_BASE = '/api/v1/integrations';
const [MOCK, BINOM, TELEGRAM] = [1, 2, 3];
const EXTERNAL_ID = 'mock-433';
const OTHER_EXTERNAL_ID = 'mock-434';

const admin = signInAs(ADMIN);
const buyer = signInAs(BUYER);

let mockApi;
/** Starts the real mock service. options: a simulated failure. */
async function startMockApi(options) {
  await stopMockApi();
  const app = createMockApi({ apiKey: env.mockApi.apiKey, ...options });
  mockApi = await new Promise((resolve) => {
    const server = app.listen(new URL(env.mockApi.url).port, () => resolve(server));
  });
}
async function stopMockApi() {
  mockApi?.closeAllConnections();
  await new Promise((resolve) => (mockApi ? mockApi.close(resolve) : resolve()));
  mockApi = undefined;
}

const sync = (id = MOCK) => admin.post(`${URL_BASE}/${id}/sync`);
const readRows = async () =>
  (
    await pool.query(
      `SELECT campaign_id, date, clicks, spend, data_source FROM campaign_statistics
       ORDER BY campaign_id, date`,
    )
  ).rows;
const readLogs = async () =>
  (await admin.get(`${URL_BASE}/${MOCK}/logs`).expect(200)).body.data;

async function insertLinkedCampaign(externalId = EXTERNAL_ID, fields) {
  const id = await insertCampaign(fields);
  await pool.query(
    'UPDATE campaigns SET integration_id = $2, external_id = $3 WHERE id = $1',
    [id, MOCK, externalId],
  );
  return id;
}

/** After a successful run the next one reads only three days. */
const insertSuccess = () =>
  pool.query(
    `INSERT INTO synchronization_logs (integration_id, trigger_type, status, finished_at)
     VALUES ($1, 'schedule', 'success', now())`,
    [MOCK],
  );

beforeAll(() => startMockApi());
beforeEach(createFixture);
afterAll(async () => {
  await stopMockApi();
  await closeDatabase();
});

describe('synchronization', () => {
  it('saves the same numbers as the provider has', async () => {
    const id = await insertLinkedCampaign();
    const expected = getStatistics({
      from: daysAgo(29),
      to: daysAgo(1),
      campaignId: EXTERNAL_ID,
    });

    const { data } = (await sync().expect(200)).body;
    const rows = await readRows();

    expect(data).toMatchObject({
      from: daysAgo(29),
      to: today,
      recordsProcessed: rows.length,
    });
    const past = rows.filter((row) => row.date !== today);
    expect(past.length).toBeGreaterThan(20);
    expect(past).toEqual(
      expected.map((row) => ({
        campaign_id: id,
        date: row.date,
        clicks: row.clicks,
        spend: `${row.spend}00`,
        data_source: 'mock',
      })),
    );
  });

  it('gives the same result when it runs twice', async () => {
    await insertLinkedCampaign();
    await sync().expect(200);
    const isPast = (row) => row.date !== today;
    const first = (await readRows()).filter(isPast);

    await sync().expect(200);
    expect((await readRows()).filter(isPast)).toEqual(first);
    expect(await readLogs()).toHaveLength(2);
  });

  it('never replaces numbers entered by a person', async () => {
    const id = await insertLinkedCampaign();
    await insertStatistics(id, daysAgo(1), [1, 1, 0, '1.00', '0.00'], 'manual');
    await insertStatistics(id, daysAgo(2), [1, 1, 0, '1.00', '0.00'], 'mock');
    await sync().expect(200);

    const byDate = Object.fromEntries((await readRows()).map((row) => [row.date, row]));
    expect(byDate[daysAgo(1)]).toMatchObject({ clicks: 1, data_source: 'manual' });
    expect(byDate[daysAgo(2)].clicks).not.toBe(1);
  });

  it('skips archived campaigns and those that are not linked', async () => {
    await insertLinkedCampaign(EXTERNAL_ID, { status: 'archived' });
    await insertCampaign();
    expect((await sync().expect(200)).body.data.recordsProcessed).toBe(0);
    expect(await readRows()).toEqual([]);
  });

  it('writes who started it and marks the connection', async () => {
    await sync().expect(200);
    const [log] = await readLogs();
    expect(log).toMatchObject({
      status: 'success',
      trigger: 'manual',
      startedBy: 'Ada Admin',
    });

    const { data } = (await admin.get(URL_BASE)).body;
    expect(data[0]).toMatchObject({ connectionStatus: 'connected' });
    const status = (await buyer.get('/api/v1/sync-status').expect(200)).body.data;
    expect(status.lastSuccessAt).toBe(log.finishedAt);
  });

  it('runs once when two people press the button together', async () => {
    const statuses = (await Promise.all([sync(), sync()])).map((res) => res.status);
    expect(statuses.toSorted()).toEqual([200, 409]);
  });

  it('continues after a run that was interrupted by a restart', async () => {
    const insertRunning = (age) =>
      pool.query(
        `INSERT INTO synchronization_logs (integration_id, trigger_type, started_at)
         VALUES ($1, 'schedule', now() - $2::interval)`,
        [MOCK, age],
      );
    await insertRunning('1 minute');
    await sync().expect(409);

    await pool.query('DELETE FROM synchronization_logs');
    await insertRunning('1 hour');
    await sync().expect(200);
    expect((await readLogs()).map((log) => log.errorCode)).toEqual([null, 'INTERRUPTED']);
  });
});

describe('an unavailable provider', () => {
  afterAll(() => startMockApi());

  it.each([
    ['downtime', { failureMode: 'downtime' }, 'UNREACHABLE'],
    ['errors 500', { failureMode: 'server_error' }, 'PROVIDER_FAILED'],
    ['incomplete answers', { failureMode: 'incomplete' }, 'INVALID_RESPONSE'],
    ['a wrong key', { apiKey: 'another-key' }, 'ACCESS_DENIED'],
  ])('%s: keeps the data and records the reason', async (_, options, code) => {
    await startMockApi(options);
    const id = await insertLinkedCampaign();
    await insertStatistics(id, daysAgo(1), [9, 9, 0, '9.00', '0.00']);

    const { body } = await sync().expect(502);
    expect(body.error.code).toBe(code);

    expect(await readRows()).toHaveLength(1);
    const [log] = await readLogs();
    expect(log).toMatchObject({ status: 'failed', errorCode: code, recordsProcessed: 0 });
    const { data } = (await admin.get(URL_BASE)).body;
    expect(data[0].connectionStatus).toBe('unavailable');
  });

  it('survives a temporary failure', async () => {
    let requestCount = 0;
    await stopMockApi();
    const healthy = createMockApi({ apiKey: env.mockApi.apiKey });
    const { createServer } = await import('node:http');
    mockApi = createServer((req, res) => {
      requestCount += 1;
      if (requestCount === 1) {
        res.writeHead(429, { 'Retry-After': '0' }).end();
      } else {
        healthy(req, res);
      }
    });
    await new Promise((resolve) =>
      mockApi.listen(new URL(env.mockApi.url).port, resolve),
    );
    await insertSuccess();
    await sync().expect(200);
    expect(requestCount).toBeGreaterThan(1);
  });
});

describe('connection test', () => {
  it('reports success', async () => {
    const { data } = (await admin.post(`${URL_BASE}/${MOCK}/test`).expect(200)).body;
    expect(data.connectionStatus).toBe('connected');
    expect(data.lastCheckedAt).not.toBeNull();
  });

  it('explains which variables are missing', async () => {
    const { error } = (await admin.post(`${URL_BASE}/${BINOM}/test`).expect(409)).body;
    expect(error.code).toBe('NOT_CONFIGURED');
    expect(error.message).toContain('BINOM_API_KEY');
  });

  it('refuses integrations without statistics and unknown ones', async () => {
    await sync(TELEGRAM).expect(409);
    await sync(999).expect(404);
  });

  it('is closed for media buyers', async () => {
    await buyer.post(`${URL_BASE}/${MOCK}/test`).expect(403);
    await buyer.post(`${URL_BASE}/${MOCK}/sync`).expect(403);
    await buyer.get(`${URL_BASE}/${MOCK}/campaigns`).expect(403);
  });
});

describe('links between campaigns', () => {
  const LINKS = `${URL_BASE}/${MOCK}/links`;
  const link = (campaignId, externalId = EXTERNAL_ID) =>
    admin.post(LINKS).send({ campaignId, externalId });

  it('loads 30 days at once and shows the link', async () => {
    const id = await insertCampaign();
    await insertSuccess();
    const { data } = (await link(id).expect(201)).body;
    expect(data.recordsProcessed).toBeGreaterThan(20);

    const campaigns = (await admin.get(`${URL_BASE}/${MOCK}/campaigns`)).body.data;
    const linked = campaigns.filter((item) => item.campaign);
    expect(linked).toEqual([
      expect.objectContaining({
        externalId: EXTERNAL_ID,
        campaign: { id, name: 'Test campaign' },
      }),
    ]);
    expect((await readActivity()).at(-1)).toMatchObject({ entity_id: id });
  });

  it('links one to one', async () => {
    const [first, second] = [await insertCampaign(), await insertCampaign()];
    await link(first).expect(201);
    await link(second).expect(409);
    await link(first, OTHER_EXTERNAL_ID).expect(409);
    await link(999, OTHER_EXTERNAL_ID).expect(404);
    await link(second, 'mock-1').expect(502); // unknown to the provider
  });

  it('removes a link and keeps the statistics', async () => {
    await link(await insertCampaign()).expect(201);
    const before = await readRows();
    await admin.delete(LINKS).query({ externalId: EXTERNAL_ID }).expect(204);
    await admin.delete(LINKS).query({ externalId: EXTERNAL_ID }).expect(404);
    expect(await readRows()).toEqual(before);
  });
});

describe('getSyncRange', () => {
  const DAY = '2026-03-31';
  it.each([
    ['the first run', null, '2026-03-02'],
    ['a usual run', '2026-03-31', '2026-03-29'],
    ['a week without the server', '2026-03-24', '2026-03-23'],
    ['a very long break', '2025-01-01', '2026-01-01'],
  ])('%s', (_, lastSuccess, from) => {
    expect(getSyncRange(lastSuccess, DAY)).toEqual({ from, to: DAY });
  });
});

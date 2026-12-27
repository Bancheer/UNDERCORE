import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createMockApi } from '../src/app.js';
import { parseConfig } from '../src/config.js';

const KEY = 'test-key';
const today = new Date().toISOString().slice(0, 10);
const LAST_YEAR = { from: '2020-01-01', to: today };

/** Sends a GET with the key. options: the simulated failure. */
function get(path, options) {
  const app = createMockApi({ apiKey: KEY, ...options });
  return request(app).get(path).set('X-Api-Key', KEY);
}

afterEach(() => vi.restoreAllMocks());

describe('mock API', () => {
  it('answers a health check without a key and refuses everything else', async () => {
    const app = createMockApi({ apiKey: KEY });
    await request(app).get('/api/health').expect(200, { status: 'ok' });
    await request(app).get('/api/campaigns').expect(401);
    await request(app).get('/api/campaigns').set('X-Api-Key', 'wrong').expect(401);
  });

  it('gives campaigns page by page', async () => {
    const first = (await get('/api/campaigns?limit=30').expect(200)).body;
    const second = (await get('/api/campaigns?limit=30&page=2').expect(200)).body;

    expect(first.pagination).toEqual({ page: 1, limit: 30, total: 50, total_pages: 2 });
    const ids = [...first.data, ...second.data].map((row) => row.id);
    expect(new Set(ids).size).toBe(50);
  });

  it('gives one campaign and its statistics', async () => {
    const { id } = (await get('/api/campaigns?status=active&limit=1')).body.data[0];

    expect((await get(`/api/campaigns/${id}`).expect(200)).body.data.id).toBe(id);
    const { data } = (await get(`/api/statistics/${id}`).query(LAST_YEAR).expect(200))
      .body;
    expect(data.length).toBeGreaterThan(0);
    expect(data.every((row) => row.campaign_id === id)).toBe(true);
    await get('/api/campaigns/mock-1').expect(404);
    await get('/api/statistics/mock-1').query(LAST_YEAR).expect(404);
  });

  it('filters statistics by date and requires a correct period', async () => {
    const day = { from: today, to: today };
    const { data } = (await get('/api/statistics').query(day).expect(200)).body;

    expect(data.length).toBeGreaterThan(0);
    expect(data.every((row) => row.date === today)).toBe(true);
    await get('/api/statistics').expect(400);
    await get('/api/statistics?from=2026-02-30&to=2026-03-01').expect(400);
    await get('/api/statistics?from=2026-03-02&to=2026-03-01').expect(400);
  });

  it('has a deterministic past: the same day always has the same numbers', async () => {
    const read = async () =>
      (await get('/api/statistics/mock-433').query(LAST_YEAR)).body;
    const isPast = (row) => row.date < today;
    expect((await read()).data.filter(isPast)).toEqual(
      (await read()).data.filter(isPast),
    );
  });
});

describe('simulated failures', () => {
  it('are off by default', () => {
    expect(parseConfig({})).toMatchObject({ failureMode: 'none', delayMs: 0 });
  });

  it('limits requests and says when to come back', async () => {
    const response = await get('/api/campaigns', { failureMode: 'rate_limit' });
    expect(response.status).toBe(429);
    expect(response.headers['retry-after']).toBe('2');
  });

  it('answers 500', () =>
    get('/api/campaigns', { failureMode: 'server_error' }).expect(500));

  it('breaks the connection', () =>
    expect(get('/api/campaigns', { failureMode: 'downtime' })).rejects.toThrow(
      /socket hang up|ECONNRESET/,
    ));

  it('leaves out promised fields', async () => {
    const { body } = await get('/api/campaigns', { failureMode: 'incomplete' });
    expect(body.data[0]).not.toHaveProperty('name');
  });

  it('waits before the answer', async () => {
    const startedAt = performance.now();
    await get('/api/health', { delayMs: 60 }).expect(200);
    expect(performance.now() - startedAt).toBeGreaterThanOrEqual(55);
  });

  it('breaks only a share of requests', async () => {
    vi.spyOn(Math, 'random').mockReturnValueOnce(0.2).mockReturnValueOnce(0.9);
    const app = createMockApi({
      apiKey: KEY,
      failureMode: 'server_error',
      failureRate: 0.5,
    });
    await request(app).get('/api/health').expect(500);
    await request(app).get('/api/health').expect(200);
  });
});

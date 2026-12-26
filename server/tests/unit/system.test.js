import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../../src/app.js';
import { pool } from '../../src/config/database.js';

const app = createApp();

describe('GET /api/v1/health', () => {
  it('returns the status and never queries the database', async () => {
    const query = vi.spyOn(pool, 'query');

    const response = await request(app).get('/api/v1/health');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      success: true,
      data: {
        status: 'ok',
        version: expect.stringMatching(/^\d+\.\d+\.\d+$/),
        uptimeSeconds: expect.any(Number),
        timestamp: expect.any(String),
      },
    });
    expect(query).not.toHaveBeenCalled();
  });

  it('gives every response its own request id and security headers', async () => {
    const first = await request(app).get('/api/v1/health');
    const second = await request(app).get('/api/v1/health');

    expect(first.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/);
    expect(first.headers['x-request-id']).not.toBe(second.headers['x-request-id']);
    expect(first.headers['x-content-type-options']).toBe('nosniff');
    expect(first.headers).not.toHaveProperty('x-powered-by');
  });
});

describe('GET /api/v1/ready', () => {
  it('returns 200 when the database answers', async () => {
    vi.spyOn(pool, 'query').mockResolvedValue({ rows: [] });

    const response = await request(app).get('/api/v1/ready');

    expect(response.status).toBe(200);
    expect(response.body.data).toEqual({ status: 'ready', checks: { database: 'up' } });
  });

  it('returns 503 without internal details when the database is down', async () => {
    vi.spyOn(pool, 'query').mockRejectedValue(
      new Error('connect ECONNREFUSED 10.0.0.5:5432'),
    );

    const response = await request(app).get('/api/v1/ready');

    expect(response.status).toBe(503);
    expect(response.body).toEqual({
      success: false,
      error: { code: 'DATABASE_UNAVAILABLE', message: 'The database is not available' },
    });
  });
});

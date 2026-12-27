import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../../src/app.js';
import { pool } from '../../src/config/database.js';
import { isLocalDevelopment } from '../../src/middleware/temporaryUser.js';

describe('access before Phase 4', () => {
  it.each([
    ['development', '127.0.0.1', true],
    ['development', '::1', true],
    ['test', '::ffff:127.0.0.1', true],
    ['production', '127.0.0.1', false],
    ['development', '192.168.0.15', false],
    ['development', undefined, false],
  ])('%s from %s: %s', (nodeEnv, address, expected) => {
    expect(isLocalDevelopment(nodeEnv, address)).toBe(expected);
  });

  it.each([
    Object.assign(new Error('connect'), { code: 'ECONNREFUSED' }),
    Object.assign(new Error('terminating connection'), { code: '57P01' }),
    new Error('timeout exceeded when trying to connect'),
  ])('answers 503 when the database is down: %s', async (error) => {
    vi.spyOn(pool, 'query').mockRejectedValue(error);
    const response = await request(createApp()).get('/api/v1/campaigns');

    expect(response.status).toBe(503);
    expect(response.body.error).toEqual({
      code: 'DATABASE_UNAVAILABLE',
      message: 'The database is not available',
    });
  });
});

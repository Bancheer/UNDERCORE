import jwt from 'jsonwebtoken';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../../src/app.js';
import { pool } from '../../src/config/database.js';
import { env } from '../../src/config/env.js';
import { buildCampaignConditions } from '../../src/repositories/campaignFilters.js';
import { canAccess, getOwnerId } from '../../src/services/access.js';
import { SESSION_COOKIE } from '../../src/utils/sessionCookie.js';
import { createSessionToken, readSessionToken } from '../../src/utils/sessionToken.js';

const app = createApp();
const USER = { id: 7, tokenVersion: 3 };
const sendToken = (token) =>
  request(app).get('/api/v1/campaigns').set('Cookie', `${SESSION_COOKIE}=${token}`);

describe('session token', () => {
  it('names the user and contains nothing private', () => {
    const token = createSessionToken(USER, { remember: true });

    expect(readSessionToken(token)).toEqual({
      userId: 7,
      version: 3,
      remember: true,
      isDemo: false,
    });
    expect(Object.keys(jwt.decode(token)).sort()).toEqual(
      ['exp', 'iat', 'remember', 'sub', 'version'].sort(),
    );
  });

  it.each([
    ['12 hours', false, 12 * 60 * 60],
    ['30 days', true, 30 * 24 * 60 * 60],
  ])('is valid for %s', (_, remember, seconds) => {
    const { exp, iat } = jwt.decode(createSessionToken(USER, { remember }));
    expect(exp - iat).toBe(seconds);
  });

  it.each([
    ['missing', undefined],
    ['not a token', 'abc'],
    ['signed with another secret', jwt.sign({ version: 3 }, 'x'.repeat(40))],
    ['unsigned', jwt.sign({ version: 3 }, null, { algorithm: 'none' })],
    ['signed differently', jwt.sign({}, env.jwtSecret, { algorithm: 'HS512' })],
    ['expired', jwt.sign({ version: 3 }, env.jwtSecret, { expiresIn: -1 })],
  ])('is refused when it is %s', (_, token) => {
    expect(readSessionToken(token)).toBeNull();
  });
});

describe('requests without a session', () => {
  it.each(['campaigns', 'statistics', 'dashboard/summary', 'traffic-sources', 'users'])(
    'GET /%s answers 401 and does not touch the database',
    async (path) => {
      const query = vi.spyOn(pool, 'query');
      const response = await request(app).get(`/api/v1/${path}`);

      expect(response.status).toBe(401);
      expect(response.body.error.code).toBe('UNAUTHENTICATED');
      expect(query).not.toHaveBeenCalled();
    },
  );

  it.each([
    Object.assign(new Error('connect'), { code: 'ECONNREFUSED' }),
    Object.assign(new Error('terminating connection'), { code: '57P01' }),
    new Error('timeout exceeded when trying to connect'),
  ])('answers 503, not 401, when the database is down: %s', async (error) => {
    vi.spyOn(pool, 'query').mockRejectedValue(error);
    const response = await sendToken(createSessionToken(USER));

    expect(response.status).toBe(503);
    expect(response.body.error).toEqual({
      code: 'DATABASE_UNAVAILABLE',
      message: 'The database is not available',
    });
  });
});

describe('requests from other sites', () => {
  const logout = (origin) =>
    request(app).post('/api/v1/auth/logout').set('Origin', origin);

  it.each(['https://evil.example', 'http://localhost:5173.evil.example', 'null'])(
    'refuses a change from %s',
    async (origin) => {
      const response = await logout(origin);

      expect(response.status).toBe(403);
      expect(response.body.error.code).toBe('INVALID_ORIGIN');
    },
  );

  it('accepts a change from the application itself', async () => {
    expect((await logout(env.appOrigin)).status).toBe(204);
  });

  it('never allows other sites to read answers', async () => {
    const response = await request(app)
      .get('/api/v1/health')
      .set('Origin', 'https://evil.example');

    expect(response.headers).not.toHaveProperty('access-control-allow-origin');
  });
});

describe('ownership rules', () => {
  const admin = { id: 1, role: 'admin' };
  const buyer = { id: 2, role: 'media_buyer' };

  it('gives an administrator everything and a media buyer their own', () => {
    expect([getOwnerId(admin), getOwnerId(buyer)]).toEqual([null, 2]);
    expect([canAccess(admin, 2), canAccess(buyer, 2), canAccess(buyer, 3)]).toEqual([
      true,
      true,
      false,
    ]);
  });

  it('fails instead of returning all campaigns when the owner is forgotten', () => {
    expect(() => buildCampaignConditions({}, [])).toThrow('ownerId is missing');
  });
});

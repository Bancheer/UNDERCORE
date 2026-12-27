import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { closeDatabase, pool } from '../../src/config/database.js';
import { hashPassword } from '../../src/services/passwords.js';
import {
  ADMIN,
  BUYER,
  createFixture,
  readActivity,
  signInAs,
} from '../helpers/fixture.js';

const app = createApp();
const URL = '/api/v1/auth';
const PASSWORD = 'correct horse battery';
const NEW_PASSWORD = 'another long password';
const ACCOUNT = { email: 'buyer@example.com', password: PASSWORD };
const PROFILE = {
  id: BUYER,
  fullName: 'Ben Buyer',
  email: 'buyer@example.com',
  role: 'media_buyer',
  preferences: { theme: 'dark', timezone: 'UTC', defaultDateRange: 'last30' },
};
let passwordHash;

beforeAll(async () => {
  passwordHash = await hashPassword(PASSWORD);
});
beforeEach(async () => {
  await createFixture();
  await pool.query('UPDATE users SET password_hash = $1', [passwordHash]);
});
afterAll(closeDatabase);

const login = (body, agent = request(app)) => agent.post(`${URL}/login`).send(body);
const readCookie = (response) => response.headers['set-cookie']?.[0] ?? '';

/** An agent keeps cookies between requests, like a browser. */
async function openBrowser(body = ACCOUNT) {
  const agent = request.agent(app);
  await login(body, agent).expect(200);
  return agent;
}

describe('POST /auth/login', () => {
  it('opens a session with a cookie that scripts cannot read', async () => {
    const response = await login({ ...ACCOUNT, email: ' Buyer@Example.com ' });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ success: true, data: PROFILE });
    expect(readCookie(response)).toMatch(
      /^undercore_session=.+; Path=\/; HttpOnly; SameSite=Lax$/,
    );
  });

  it('keeps the cookie for 30 days only with "remember me"', async () => {
    const response = await login({ ...ACCOUNT, remember: true });
    expect(readCookie(response)).toContain(`Max-Age=${30 * 24 * 60 * 60};`);
  });

  it('saves the time of the login', async () => {
    await login(ACCOUNT);
    const { rows } = await pool.query(
      'SELECT id FROM users WHERE last_login_at IS NOT NULL',
    );
    expect(rows).toEqual([{ id: BUYER }]);
  });

  it.each([
    ['a wrong password', { ...ACCOUNT, password: 'wrong' }],
    ['an unknown email', { ...ACCOUNT, email: 'nobody@example.com' }],
    ['a deactivated account', { ...ACCOUNT, email: 'gone@example.com' }],
  ])('gives the same answer for %s', async (_, body) => {
    const response = await login(body);

    expect(response.status).toBe(401);
    expect(response.body.error).toEqual({
      code: 'INVALID_CREDENTIALS',
      message: 'Email or password is incorrect',
    });
    expect(readCookie(response)).toBe('');
  });

  it.each([
    [{}, ['email', 'password']],
    [{ ...ACCOUNT, email: 'not-an-email' }, ['email']],
    [{ ...ACCOUNT, role: 'admin' }, ['body']],
  ])('rejects %o', async (body, fields) => {
    const response = await login(body);

    expect(response.status).toBe(422);
    expect(response.body.error.details.map((item) => item.field)).toEqual(fields);
  });

  it('stops after five wrong passwords, but does not lock other accounts', async () => {
    const account = { email: 'other@example.com', password: PASSWORD };
    // All at once: a parallel attack must not get more attempts
    const attempts = await Promise.all(
      Array.from({ length: 8 }, () => login({ ...account, password: 'wrong' })),
    );
    expect(attempts.filter((response) => response.status === 401)).toHaveLength(5);

    const blocked = await login(account);
    expect(blocked.status).toBe(429);
    expect(blocked.body.error.code).toBe('TOO_MANY_ATTEMPTS');
    expect(Number(blocked.headers['retry-after'])).toBeGreaterThan(0);

    expect((await login(ACCOUNT)).status).toBe(200);
  });

  it('does not count correct passwords', async () => {
    for (let attempt = 0; attempt < 7; attempt += 1) {
      await login({ email: 'admin@example.com', password: PASSWORD }).expect(200);
    }
  });
});

describe('session', () => {
  it('returns the current user and forbids caching', async () => {
    const response = await (await openBrowser()).get(`${URL}/me`);

    expect(response.body.data).toEqual(PROFILE);
    expect(response.headers['cache-control']).toBe('no-store');
  });

  it('ends after signing out, and signing out twice is fine', async () => {
    const browser = await openBrowser();

    await browser.post(`${URL}/logout`).expect(204);
    await browser.get(`${URL}/me`).expect(401);
    await browser.post(`${URL}/logout`).expect(204);
  });

  it('ends at once when the user is deactivated', async () => {
    const browser = await openBrowser();
    await signInAs(ADMIN)
      .patch(`/api/v1/users/${BUYER}`)
      .send({ isActive: false })
      .expect(200);
    await browser.get(`${URL}/me`).expect(401);

    // The old session does not come back together with the account
    await signInAs(ADMIN)
      .patch(`/api/v1/users/${BUYER}`)
      .send({ isActive: true })
      .expect(200);
    await browser.get(`${URL}/me`).expect(401);
  });

  it('follows a change of the role without a new login', async () => {
    const browser = await openBrowser();
    await browser.get('/api/v1/users').expect(403);

    await pool.query(`UPDATE users SET role = 'admin' WHERE id = $1`, [BUYER]);
    await browser.get('/api/v1/users').expect(200);
  });
});

describe('PATCH /auth/me', () => {
  it('changes only the name and writes it to the log', async () => {
    const browser = await openBrowser();
    const response = await browser.patch(`${URL}/me`).send({ fullName: ' Ben Brown ' });

    expect(response.body.data).toEqual({ ...PROFILE, fullName: 'Ben Brown' });
    expect(await readActivity()).toMatchObject([
      { user_id: BUYER, action: 'updated', entity_id: BUYER, entity_name: 'Ben Brown' },
    ]);
  });

  it('does not let anyone make themselves an administrator', async () => {
    const browser = await openBrowser();
    await browser.patch(`${URL}/me`).send({ fullName: 'Ben', role: 'admin' }).expect(422);
  });
});

describe('PATCH /auth/password', () => {
  const change = (agent, body) => agent.patch(`${URL}/password`).send(body);
  const BODY = { currentPassword: PASSWORD, newPassword: NEW_PASSWORD };

  it('keeps this session and ends all others', async () => {
    const browser = await openBrowser({ ...ACCOUNT, remember: true });
    const phone = await openBrowser();

    const response = await change(browser, BODY);
    expect(response.status).toBe(204);
    expect(readCookie(response)).toContain('Max-Age=2592000'); // still remembered

    await browser.get(`${URL}/me`).expect(200);
    await phone.get(`${URL}/me`).expect(401);
    await login(ACCOUNT).expect(401);
    await login({ ...ACCOUNT, password: NEW_PASSWORD }).expect(200);
    expect(await readActivity()).toMatchObject([
      { user_id: BUYER, action: 'changed password', details: {} },
    ]);
  });

  it('needs the correct current password and limits the attempts', async () => {
    const browser = signInAs(ADMIN);
    const wrong = { ...BODY, currentPassword: 'wrong' };

    const response = await change(browser, wrong);
    expect(response.status).toBe(422);
    expect(response.body.error.details[0].field).toBe('currentPassword');

    for (let attempt = 2; attempt <= 5; attempt += 1) {
      await change(browser, wrong).expect(422);
    }
    await change(browser, BODY).expect(429);
  });

  it.each(['too short', PASSWORD, 'ж'.repeat(37)])(
    'rejects the new password %s',
    async (newPassword) => {
      const response = await change(signInAs(BUYER), { ...BODY, newPassword });

      expect(response.status).toBe(422);
      expect(response.body.error.details[0].field).toBe('newPassword');
    },
  );
});

import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { closeDatabase, pool } from '../../src/config/database.js';
import { createUser } from '../../src/services/userService.js';
import {
  ADMIN,
  BUYER,
  createFixture,
  daysAgo,
  INACTIVE_BUYER,
  insertCampaign,
  insertStatistics,
  OTHER_BUYER,
  readActivity,
  signInAs,
} from '../helpers/fixture.js';

const api = signInAs(ADMIN);
const URL = '/api/v1/users';
const INPUT = {
  fullName: 'Nora New',
  email: 'Nora@Example.com',
  role: 'media_buyer',
  password: 'a long first password',
};

beforeEach(createFixture);
afterAll(closeDatabase);

describe('access', () => {
  it('refuses a media buyer on every address', async () => {
    const buyer = signInAs(BUYER);
    const responses = await Promise.all([
      buyer.get(URL),
      buyer.get(`${URL}/${BUYER}`),
      buyer.post(URL).send({ ...INPUT, role: 'admin' }),
      buyer.patch(`${URL}/${BUYER}`).send({ role: 'admin' }),
    ]);
    expect(responses.map((response) => response.status)).toEqual([403, 403, 403, 403]);
  });
});

describe('GET /users', () => {
  it('never returns password hashes', async () => {
    const { body } = await api.get(URL);

    expect(body.data.map((user) => user.fullName)).toEqual([
      'Ada Admin',
      'Ben Buyer',
      'Gil Gone',
      'Olga Other',
    ]);
    expect(JSON.stringify(body)).not.toMatch(/password|token/i);
  });

  it('adds up the campaigns of every user', async () => {
    const campaign = await insertCampaign({ buyer: BUYER });
    await insertCampaign({ buyer: BUYER, status: 'paused' });
    await insertStatistics(campaign, daysAgo(2), [1000, 100, 10, '10.00', '15.00']);
    await insertStatistics(campaign, daysAgo(9), [1000, 100, 10, '99.00', '0.00']);

    const { body } = await api.get(URL).query({ from: daysAgo(3), to: daysAgo(1) });
    expect(body.data.find((user) => user.id === BUYER)).toMatchObject({
      campaigns: 2,
      activeCampaigns: 1,
      spend: '10.00',
      roi: 50,
    });
    expect(body.data.find((user) => user.id === ADMIN)).toMatchObject({
      campaigns: 0,
      spend: '0.00',
      roi: null,
    });
  });

  it('returns one user or 404', async () => {
    expect((await api.get(`${URL}/${BUYER}`)).body.data.fullName).toBe('Ben Buyer');
    await api.get(`${URL}/999`).expect(404);
  });
});

describe('POST /users', () => {
  it('creates an account that can sign in at once', async () => {
    const response = await api.post(URL).send(INPUT);

    expect(response.status).toBe(201);
    expect(response.body.data).toMatchObject({
      fullName: 'Nora New',
      email: 'nora@example.com',
      role: 'media_buyer',
      isActive: true,
      lastLoginAt: null,
    });
    expect(JSON.stringify(response.body)).not.toContain('password');
    // A separate browser: signing in replaces the cookie
    await signInAs(BUYER)
      .post('/api/v1/auth/login')
      .send({ email: 'nora@example.com', password: INPUT.password })
      .expect(200);

    const { rows } = await pool.query(
      `SELECT (SELECT COUNT(*) FROM notification_settings) AS settings,
              (SELECT COUNT(*) FROM user_preferences) AS preferences`,
    );
    // Four users of the fixture and the new one
    expect(rows[0]).toEqual({ settings: 5, preferences: 5 });
    expect(await readActivity()).toMatchObject([
      { user_id: ADMIN, action: 'created', entity_name: 'Nora New', details: {} },
    ]);
  });

  it('refuses an email that is taken, also in other letters', async () => {
    const response = await api.post(URL).send({ ...INPUT, email: 'BUYER@example.com' });

    expect(response.status).toBe(409);
    expect(await readActivity()).toEqual([]);
  });

  it('works without a person, for the command that creates the first account', async () => {
    const user = await createUser(null, { ...INPUT, role: 'admin' });

    expect(user.role).toBe('admin');
    expect(await readActivity()).toMatchObject([{ user_id: null, action: 'created' }]);
  });
});

describe('PATCH /users/:id', () => {
  const update = (id, body) => api.patch(`${URL}/${id}`).send(body);

  it('changes the fields and never logs the password itself', async () => {
    const password = 'given by the admin';
    const response = await update(BUYER, { fullName: 'Ben Brown', password });

    expect(response.status).toBe(200);
    expect(response.body.data).not.toHaveProperty('tokenVersion');
    expect(response.body.data).not.toHaveProperty('passwordHash');
    expect((await readActivity())[0].details).toEqual({
      fields: ['fullName', 'password'],
    });
    // The old session of the user is over
    await signInAs(BUYER).get('/api/v1/auth/me').expect(401);
  });

  it('names activation and deactivation in the log', async () => {
    await update(BUYER, { isActive: false }).expect(200);
    await update(BUYER, { isActive: true }).expect(200);
    await update(BUYER, { isActive: true }).expect(200); // nothing changed, no record

    const actions = (await readActivity()).map((row) => row.action);
    expect(actions).toEqual(['deactivated', 'activated']);
  });

  it.each([
    { isActive: false },
    { role: 'media_buyer' },
    { password: 'a long new password' },
  ])('does not let an administrator send %o about themselves', async (body) => {
    await update(ADMIN, body).expect(409);
  });

  it('promotes only a buyer without campaigns', async () => {
    await insertCampaign({ buyer: BUYER });

    await update(BUYER, { role: 'admin' }).expect(409);
    await update(OTHER_BUYER, { role: 'admin' }).expect(200);
  });

  it('refuses a taken email and an unknown user', async () => {
    await update(BUYER, { email: 'Other@example.com' }).expect(409);
    await update(BUYER, { email: 'BUYER@example.com' }).expect(200); // their own
    await update(999, { fullName: 'Nobody' }).expect(404);
  });

  it('gives an email to one user when two ask for it at once', async () => {
    const email = 'same@example.com';
    const responses = await Promise.all([
      update(BUYER, { email }),
      update(OTHER_BUYER, { email }),
    ]);
    expect(responses.map(({ status }) => status).sort()).toEqual([200, 409]);
  });

  it('leaves one administrator when two deactivate each other at once', async () => {
    await update(OTHER_BUYER, { role: 'admin' }).expect(200);

    const responses = await Promise.all([
      update(OTHER_BUYER, { isActive: false }),
      signInAs(OTHER_BUYER).patch(`${URL}/${ADMIN}`).send({ isActive: false }),
    ]);
    const { rows } = await pool.query(
      `SELECT COUNT(*) AS count FROM users WHERE role = 'admin' AND is_active`,
    );
    expect(rows[0].count).toBe(1);
    expect(responses.filter((response) => response.status === 200)).toHaveLength(1);
  });
});

describe('POST /users/:id/campaigns', () => {
  const assign = (userId, ids) => api.post(`${URL}/${userId}/campaigns`).send({ ids });

  it('moves campaigns and writes each of them to the log', async () => {
    const moved = await insertCampaign({ name: 'Moved', buyer: BUYER });
    const own = await insertCampaign({ name: 'Own', buyer: OTHER_BUYER });

    const { body } = await assign(OTHER_BUYER, [moved, own, moved]).expect(200);

    expect(body.data).toEqual({ assigned: 1 });
    expect(await readActivity()).toMatchObject([
      { action: 'assigned', entity_id: moved, details: { assignedTo: 'Olga Other' } },
    ]);
    await signInAs(BUYER).get(`/api/v1/campaigns/${moved}`).expect(404);
  });

  it('moves nothing when one campaign is unknown', async () => {
    const id = await insertCampaign({ buyer: BUYER });

    await assign(OTHER_BUYER, [id, 999]).expect(404);
    await signInAs(BUYER).get(`/api/v1/campaigns/${id}`).expect(200);
  });

  it.each([ADMIN, INACTIVE_BUYER, 999])('refuses user %i', async (userId) => {
    const id = await insertCampaign({ buyer: BUYER });
    await assign(userId, [id]).expect(422);
  });
});

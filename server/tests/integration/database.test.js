import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { closeDatabase, pool } from '../../src/config/database.js';

afterAll(closeDatabase);

describe('PostgreSQL connection', () => {
  it('uses the separate test database', async () => {
    const { rows } = await pool.query('SELECT current_database() AS name');

    expect(rows[0].name).toMatch(/_test$/);
  });

  it('makes the application ready', async () => {
    const response = await request(createApp()).get('/api/v1/ready');

    expect(response.status).toBe(200);
  });
});

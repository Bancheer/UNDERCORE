import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { errorHandler } from '../../src/middleware/errorHandler.js';

const app = createApp();

describe('error responses', () => {
  it('returns 404 in the common format for an unknown route', async () => {
    const response = await request(app).get('/api/v1/unknown');

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      success: false,
      error: { code: 'NOT_FOUND', message: 'The requested resource was not found' },
    });
  });

  it('returns 400 for invalid JSON', async () => {
    const response = await request(app)
      .post('/api/v1/health')
      .set('Content-Type', 'application/json')
      .send('{"name": ');

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('INVALID_JSON');
  });

  it('returns 413 for a body over the limit', async () => {
    const response = await request(app)
      .post('/api/v1/health')
      .send({ text: 'x'.repeat(101 * 1024) });

    expect(response.status).toBe(413);
    expect(response.body.error.code).toBe('PAYLOAD_TOO_LARGE');
  });

  it('hides the details of an unexpected error', async () => {
    const brokenApp = express();
    brokenApp.get('/', async () => {
      throw new Error('internal detail');
    });
    brokenApp.use(errorHandler);

    const response = await request(brokenApp).get('/');

    expect(response.status).toBe(500);
    expect(response.body.error.code).toBe('INTERNAL_ERROR');
    expect(response.text).not.toContain('internal detail');
  });
});

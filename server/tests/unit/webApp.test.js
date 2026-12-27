import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';

const PAGE = '<!doctype html><div id="root"></div>';
const SCRIPT = `console.log("${'a'.repeat(2000)}")`;

let folder;
let app;

beforeAll(async () => {
  folder = await mkdtemp(path.join(tmpdir(), 'undercore-'));
  await mkdir(path.join(folder, 'assets'));
  await writeFile(path.join(folder, 'index.html'), PAGE);
  await writeFile(path.join(folder, 'favicon.svg'), '<svg/>');
  await writeFile(path.join(folder, 'assets/index-abc123.js'), SCRIPT);
  app = createApp({ webAppFolder: folder });
});

afterAll(() => rm(folder, { recursive: true }));

describe('the built React application', () => {
  it.each(['/', '/campaigns', '/campaigns/5?tab=notes', '/apiary'])(
    'sends the page for %s',
    async (address) => {
      const response = await request(app).get(address).expect(200);
      expect(response.text).toBe(PAGE);
      expect(response.headers['content-type']).toContain('text/html');
      expect(response.headers['cache-control']).toBe('no-cache');
      expect(response.headers['content-security-policy']).toContain("script-src 'self'");
    },
  );

  it('lets the browser keep files with a hash and sends them compressed', async () => {
    const response = await request(app).get('/assets/index-abc123.js').expect(200);
    expect(response.headers['cache-control']).toBe('public, max-age=31536000, immutable');
    expect(response.headers['content-encoding']).toBe('gzip');
    await request(app).get('/favicon.svg').expect(200);
  });

  it.each(['/api', '/api/v1/unknown', '/assets/index-old.js', '/.env', '/robots.txt'])(
    'answers 404 for %s instead of the page',
    async (address) => {
      const response = await request(app).get(address).expect(404);
      expect(response.body.success).toBe(false);
    },
  );

  it('does not give away files outside the folder', async () => {
    await request(app).get('/assets/..%2f..%2f..%2fetc%2fpasswd').expect(404);
  });

  it('keeps the API working and refuses to change anything through a page address', async () => {
    await request(app).get('/api/v1/health').expect(200);
    await request(app).post('/campaigns').expect(404);
  });
});

it('refuses to start without the built files', () => {
  expect(() => createApp({ webAppFolder: '/nowhere' })).toThrow('npm run build');
});

it('answers only to API requests during development', async () => {
  await request(createApp()).get('/').expect(404);
});

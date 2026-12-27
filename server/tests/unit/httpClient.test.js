import { createServer } from 'node:http';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { getJson, parseRetryAfter } from '../../src/integrations/httpClient.js';

/** Real HTTP: a server that gives the listed answers one after another. */
let server;
let requestCount;

async function serve(...answers) {
  requestCount = 0;
  server = createServer((req, res) => {
    const answer = answers[Math.min(requestCount, answers.length - 1)];
    requestCount += 1;
    answer(req, res);
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  return `http://127.0.0.1:${server.address().port}/`;
}

const send =
  (status, body = '{}', headers = {}) =>
  (req, res) => {
    res.writeHead(status, headers);
    res.end(body);
  };
const breakConnection = (req) => req.socket.destroy();
const neverAnswer = () => {};
// Without a pause between attempts the tests stay fast
const NOW = { 'Retry-After': '0' };

afterEach(() => {
  server?.closeAllConnections();
  server?.close();
});

describe('getJson', () => {
  it('sends headers and returns the parsed body', async () => {
    const url = await serve((req, res) =>
      res.end(JSON.stringify({ key: req.headers['x-api-key'] })),
    );
    expect(await getJson(url, { headers: { 'X-Api-Key': 'abc' } })).toEqual({
      key: 'abc',
    });
  });

  it.each([429, 500, 503])('tries again after %i', async (status) => {
    const url = await serve(send(status, '', NOW), send(200, '{"ok":true}'));
    expect(await getJson(url)).toEqual({ ok: true });
    expect(requestCount).toBe(2);
  });

  it('gives up after three attempts', async () => {
    const url = await serve(send(500, '', NOW));
    await expect(getJson(url)).rejects.toMatchObject({
      code: 'PROVIDER_FAILED',
      statusCode: 502,
    });
    expect(requestCount).toBe(3);
  });

  it.each([
    [401, 'ACCESS_DENIED'],
    [404, 'REQUEST_REJECTED'],
  ])('does not repeat a request after %i', async (status, code) => {
    const url = await serve(send(status));
    await expect(getJson(url)).rejects.toMatchObject({ code });
    expect(requestCount).toBe(1);
  });

  it('does not wait when the provider asks for a long pause', async () => {
    const url = await serve(send(429, '', { 'Retry-After': '3600' }));
    await expect(getJson(url)).rejects.toMatchObject({ code: 'RATE_LIMITED' });
    expect(requestCount).toBe(1);
  });

  it('waits longer before every next attempt', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const times = [];
    const url = await serve((req) => {
      times.push(performance.now());
      breakConnection(req);
    });
    await expect(getJson(url)).rejects.toMatchObject({ code: 'UNREACHABLE' });
    expect(times).toHaveLength(3);
    expect(times[2] - times[1]).toBeGreaterThan((times[1] - times[0]) * 1.4);
  });

  it('stops waiting for a silent provider', async () => {
    const url = await serve(neverAnswer, send(200, '{"ok":true}'));
    expect(await getJson(url, { timeoutMs: 50 })).toEqual({ ok: true });
  });

  it('stops completely when the caller cancels', async () => {
    const url = await serve(neverAnswer);
    const signal = AbortSignal.timeout(50);
    await expect(getJson(url, { signal })).rejects.toMatchObject({ code: 'TIMEOUT' });
    expect(requestCount).toBe(1);
  });

  it.each(['<html></html>', '{"data": [', ''])('refuses the body %j', async (body) => {
    const url = await serve(send(200, body));
    await expect(getJson(url)).rejects.toMatchObject({ code: 'INVALID_RESPONSE' });
  });

  it('does not follow a redirect, which could receive the key', async () => {
    const url = await serve(send(302, '', { Location: '/other', ...NOW }));
    await expect(getJson(url)).rejects.toMatchObject({ code: 'UNREACHABLE' });
  });
});

describe('parseRetryAfter', () => {
  const now = Date.parse('2026-01-15T10:00:00Z');
  it.each([
    [null, null],
    ['5', 5000],
    ['Thu, 15 Jan 2026 10:00:20 GMT', 20_000],
    ['Thu, 15 Jan 2026 09:00:00 GMT', 0],
    ['soon', null],
  ])('%s means %s', (value, expected) => {
    expect(parseRetryAfter(value, now)).toBe(expected);
  });
});

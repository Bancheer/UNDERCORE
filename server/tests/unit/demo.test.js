import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => vi.unstubAllEnvs());

/** The setting is read once at the start, so the modules are loaded again. */
async function loadWith(DEMO_LOGIN) {
  vi.stubEnv('DEMO_LOGIN', DEMO_LOGIN);
  vi.resetModules();
  const [{ createApp }, database, tokens] = await Promise.all([
    import('../../src/app.js'),
    import('../../src/config/database.js'),
    import('../../src/utils/sessionToken.js'),
  ]);
  return { app: createApp(), ...database, ...tokens };
}

describe('without DEMO_LOGIN', () => {
  it('has no demo and accepts no demo sessions', async () => {
    const { app, createSessionToken, readSessionToken, runInDemo } =
      await loadWith('false');
    const token = createSessionToken({ id: 1, tokenVersion: 1 }, { isDemo: true });

    expect(readSessionToken(token)).toBeNull();
    expect(() => runInDemo(() => {})).toThrow('turned off');
    const response = await request(app).post('/api/v1/auth/demo').send({ role: 'admin' });
    expect(response.status).toBe(404);
  });
});

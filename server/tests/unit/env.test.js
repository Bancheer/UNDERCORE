import { describe, expect, it } from 'vitest';
import { parseEnv } from '../../src/config/env.js';

const DATABASE_URL = 'postgresql://user:very-private@localhost:5432/example';

const JWT_SECRET = 'a-secret-that-is-long-enough-for-us';
const REQUIRED = { DATABASE_URL, JWT_SECRET };

describe('parseEnv', () => {
  it('applies defaults for everything that is not a secret', () => {
    expect(parseEnv(REQUIRED)).toEqual({
      nodeEnv: 'development',
      port: 3000,
      logLevel: 'info',
      databaseUrl: DATABASE_URL,
      databasePoolMax: 10,
      jwtSecret: JWT_SECRET,
      appOrigin: 'http://localhost:5173',
      clientIpHeader: undefined,
      isDemoEnabled: false,
      mockApi: { url: 'http://localhost:4000', apiKey: 'local-mock-key' },
      binom: { reportUrl: undefined, apiKey: undefined },
      telegram: {
        token: undefined,
        apiUrl: 'https://api.telegram.org',
        cooldownMinutes: 360,
      },
      jobs: { isEnabled: true, alertsCron: '*/5 * * * *', cleanupCron: '30 3 * * *' },
    });
  });

  it('does not assume a mock service in production', () => {
    const production = { NODE_ENV: 'production', APP_ORIGIN: 'https://a.example' };
    expect(parseEnv({ ...REQUIRED, ...production }).mockApi.url).toBeUndefined();
  });

  it('rejects a wrong schedule and a wrong token', () => {
    expect(() => parseEnv({ ...REQUIRED, ALERTS_CRON: 'often' })).toThrow(/ALERTS_CRON/);
    expect(() => parseEnv({ ...REQUIRED, TELEGRAM_BOT_TOKEN: 'abc' })).toThrow(
      /TELEGRAM_BOT_TOKEN/,
    );
  });

  it('treats an empty variable as not set', () => {
    expect(parseEnv({ ...REQUIRED, BINOM_API_KEY: '' }).binom.apiKey).toBeUndefined();
  });

  it('refuses to send a tracker key without encryption', () => {
    const check = (BINOM_REPORT_URL) => parseEnv({ ...REQUIRED, BINOM_REPORT_URL });
    expect(() => check('http://tracker.example/')).toThrow(/BINOM_REPORT_URL/);
    expect(check('https://tracker.example/').binom.reportUrl).toBeTruthy();
  });

  it('converts PORT from a string to a number', () => {
    expect(parseEnv({ ...REQUIRED, PORT: '8080' }).port).toBe(8080);
  });

  it('throws when DATABASE_URL is missing', () => {
    expect(() => parseEnv({})).toThrow(/DATABASE_URL/);
  });

  it.each(['abc', '0', '70000', '30.5'])('rejects PORT=%s', (PORT) => {
    expect(() => parseEnv({ ...REQUIRED, PORT })).toThrow(/PORT/);
  });

  it.each([undefined, '', 'short'])('refuses to start with JWT_SECRET=%s', (secret) => {
    expect(() => parseEnv({ DATABASE_URL, JWT_SECRET: secret })).toThrow(/JWT_SECRET/);
  });

  it('requires the public address in production', () => {
    const production = { ...REQUIRED, NODE_ENV: 'production' };

    expect(() => parseEnv(production)).toThrow(/APP_ORIGIN/);
    expect(parseEnv({ ...production, APP_ORIGIN: 'https://a.example' }).appOrigin).toBe(
      'https://a.example',
    );
  });

  it.each(['example.com', 'https://a.example/', 'https://a.example/app'])(
    'rejects APP_ORIGIN=%s, which no browser would send',
    (APP_ORIGIN) => {
      expect(() => parseEnv({ ...REQUIRED, APP_ORIGIN })).toThrow(/APP_ORIGIN/);
    },
  );

  it('does not print the rejected value, which may contain a password', () => {
    const wrongProtocol = DATABASE_URL.replace('postgresql', 'mysql');

    expect(() => parseEnv({ ...REQUIRED, DATABASE_URL: wrongProtocol })).toThrow(
      expect.objectContaining({ message: expect.not.stringContaining('very-private') }),
    );
  });
});

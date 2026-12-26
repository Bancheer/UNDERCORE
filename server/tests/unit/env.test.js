import { describe, expect, it } from 'vitest';
import { parseEnv } from '../../src/config/env.js';

const DATABASE_URL = 'postgresql://user:very-private@localhost:5432/example';

describe('parseEnv', () => {
  it('applies defaults when only DATABASE_URL is set', () => {
    expect(parseEnv({ DATABASE_URL })).toEqual({
      nodeEnv: 'development',
      port: 3000,
      logLevel: 'info',
      databaseUrl: DATABASE_URL,
      databasePoolMax: 10,
    });
  });

  it('converts PORT from a string to a number', () => {
    expect(parseEnv({ DATABASE_URL, PORT: '8080' }).port).toBe(8080);
  });

  it('throws when DATABASE_URL is missing', () => {
    expect(() => parseEnv({})).toThrow(/DATABASE_URL/);
  });

  it.each(['abc', '0', '70000', '30.5'])('rejects PORT=%s', (PORT) => {
    expect(() => parseEnv({ DATABASE_URL, PORT })).toThrow(/PORT/);
  });

  it('does not print the rejected value, which may contain a password', () => {
    const wrongProtocol = DATABASE_URL.replace('postgresql', 'mysql');

    expect(() => parseEnv({ DATABASE_URL: wrongProtocol })).toThrow(
      expect.objectContaining({ message: expect.not.stringContaining('very-private') }),
    );
  });
});

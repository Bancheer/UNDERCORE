import { describe, expect, it } from 'vitest';
import { assertDemoDataAllowed } from '../../database/demoGuard.js';

const LOCAL_URL = 'postgresql://user:secret@localhost:5432/undercore_dev';

function check(databaseUrl, nodeEnv = 'development') {
  return () => assertDemoDataAllowed({ nodeEnv, databaseUrl });
}

describe('assertDemoDataAllowed', () => {
  it('allows local development and test databases', () => {
    expect(check(LOCAL_URL)).not.toThrow();
    expect(check('postgresql://user@127.0.0.1/undercore_test', 'test')).not.toThrow();
  });

  it('refuses in production even with a local database', () => {
    expect(check(LOCAL_URL, 'production')).toThrow('NODE_ENV');
  });

  it.each([
    'postgresql://user:secret@db.example.com:5432/undercore_dev',
    'postgresql://user:secret@localhost:5432/undercore_dev?host=db.example.com',
  ])('refuses a remote database: %s', (url) => {
    expect(check(url)).toThrow('on this computer');
  });

  it('refuses a local database with an unexpected name', () => {
    expect(check('postgresql://user@localhost/undercore')).toThrow('_dev or _test');
  });

  it('never shows the password in the message', () => {
    expect(check('postgresql://user:secret@db.example.com/undercore_dev')).toThrow(
      expect.not.stringContaining('secret'),
    );
  });
});

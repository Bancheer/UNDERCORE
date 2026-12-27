import { existsSync } from 'node:fs';
import { defineConfig } from 'vitest/config';

const envFileUrl = new URL('../.env', import.meta.url);

if (existsSync(envFileUrl)) {
  process.loadEnvFile(envFileUrl);
}

const testDatabaseUrl =
  process.env.TEST_DATABASE_URL ??
  'postgresql://undercore:undercore_dev@localhost:5432/undercore_test';

// Safety check: tests will create and delete data, so refuse any other database.
if (!new URL(testDatabaseUrl).pathname.endsWith('_test')) {
  throw new Error(
    'TEST_DATABASE_URL must point to a database whose name ends with _test',
  );
}

export default defineConfig({
  test: {
    environment: 'node',
    restoreMocks: true,
    env: {
      NODE_ENV: 'test',
      LOG_LEVEL: 'silent',
      DATABASE_URL: testDatabaseUrl,
      JWT_SECRET: 'only-for-tests-only-for-tests-only-for-tests',
      APP_ORIGIN: 'http://localhost:5173',
    },
  },
});

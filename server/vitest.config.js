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
      DEMO_LOGIN: 'true',
      // Tests start the mock service themselves. The port depends on the process, so two
      // runs at the same time do not take it from each other.
      MOCK_API_URL: `http://127.0.0.1:${20_000 + (process.pid % 10_000)}`,
      MOCK_API_KEY: 'test-key',
      // Tests never reach the real Telegram: the address belongs to this computer
      TELEGRAM_API_URL: `http://127.0.0.1:${10_000 + (process.pid % 10_000)}`,
      TELEGRAM_BOT_TOKEN: '1:test-token',
    },
  },
});

import { existsSync } from 'node:fs';
import { z } from 'zod';

export const FAILURE_MODES = [
  'none',
  'rate_limit',
  'server_error',
  'downtime',
  'incomplete',
];

const configSchema = z.object({
  MOCK_API_PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  // Not a real secret: it protects only made-up numbers. The default is the same in
  // server/src/config/env.js, so everything works right after installation.
  MOCK_API_KEY: z.string().min(1).default('local-mock-key'),
  MOCK_API_DELAY_MS: z.coerce.number().int().min(0).max(60_000).default(0),
  MOCK_API_FAILURE_MODE: z.enum(FAILURE_MODES).default('none'),
  // 1 breaks every request, 0.3 breaks about a third of them
  MOCK_API_FAILURE_RATE: z.coerce.number().min(0).max(1).default(1),
});

export function parseConfig(rawEnv) {
  const values = configSchema.parse(rawEnv);
  return {
    port: values.MOCK_API_PORT,
    apiKey: values.MOCK_API_KEY,
    delayMs: values.MOCK_API_DELAY_MS,
    failureMode: values.MOCK_API_FAILURE_MODE,
    failureRate: values.MOCK_API_FAILURE_RATE,
  };
}

/** Variables of the terminal win over the .env file in the repository root. */
export function loadConfig() {
  const envFileUrl = new URL('../../.env', import.meta.url);
  if (existsSync(envFileUrl)) {
    process.loadEnvFile(envFileUrl);
  }
  return parseConfig(process.env);
}

import { existsSync } from 'node:fs';
import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  LOG_LEVEL: z.enum(['debug', 'info', 'error', 'silent']).default('info'),
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  DATABASE_POOL_MAX: z.coerce.number().int().min(1).max(100).default(10),
});

/**
 * Turns raw environment variables (always strings) into a validated config object.
 * Throws an error that names the invalid variables but never prints their values,
 * because DATABASE_URL contains a password.
 */
export function parseEnv(rawEnv) {
  const result = envSchema.safeParse(rawEnv);

  if (!result.success) {
    const problems = result.error.issues
      .map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`)
      .join('\n');
    throw new Error(`Invalid environment variables:\n${problems}`);
  }

  return Object.freeze({
    nodeEnv: result.data.NODE_ENV,
    port: result.data.PORT,
    logLevel: result.data.LOG_LEVEL,
    databaseUrl: result.data.DATABASE_URL,
    databasePoolMax: result.data.DATABASE_POOL_MAX,
  });
}

// The .env file lives in the repository root. Hosting platforms have no such file:
// they set real environment variables, which always win over values from .env.
// Tests get their variables from vitest.config.js and must not read .env here.
const envFileUrl = new URL('../../../.env', import.meta.url);

if (process.env.NODE_ENV !== 'test' && existsSync(envFileUrl)) {
  process.loadEnvFile(envFileUrl);
}

export const env = parseEnv(process.env);

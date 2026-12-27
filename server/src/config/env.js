import { existsSync } from 'node:fs';
import { z } from 'zod';

const DEFAULT_APP_ORIGIN = 'http://localhost:5173';

const LOCAL_MOCK_API = { url: 'http://localhost:4000', apiKey: 'local-mock-key' };

const isOrigin = (value) => URL.canParse(value) && new URL(value).origin === value;

/** An empty line such as BINOM_API_KEY= in .env means "not set". */
const optional = (schema) =>
  z.preprocess((value) => (value === '' ? undefined : value), schema.optional());

/** A key must not travel through the internet without encryption. */
const isSafeForKeys = (value) => {
  const { protocol, hostname } = new URL(value);
  return protocol === 'https:' || ['localhost', '127.0.0.1'].includes(hostname);
};

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  LOG_LEVEL: z.enum(['debug', 'info', 'error', 'silent']).default('info'),
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  DATABASE_POOL_MAX: z.coerce.number().int().min(1).max(100).default(10),
  // There is no default on purpose. A secret from the repository would be known to
  // everyone, and anyone who knows it can sign in as an administrator.
  JWT_SECRET: z
    .string('is missing, .env.example shows how to create it')
    .min(32, 'must have at least 32 characters, .env.example shows how to create it'),
  APP_ORIGIN: z
    .string()
    .refine(isOrigin, 'must look like https://example.com, without a path or a final /')
    .optional(),
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(5).default(0),

  // External systems. Without an address or a key the integration is "not configured".
  MOCK_API_URL: optional(z.url({ protocol: /^https?$/ })),
  MOCK_API_KEY: optional(z.string()),
  BINOM_REPORT_URL: optional(
    z.url({ protocol: /^https?$/ }).refine(isSafeForKeys, 'must start with https://'),
  ),
  BINOM_API_KEY: optional(z.string()),
});

/**
 * Turns raw environment variables (always strings) into a validated config object.
 * Throws an error that names the invalid variables but never prints their values,
 * because DATABASE_URL contains a password.
 */
export function parseEnv(rawEnv) {
  const result = envSchema
    .refine((values) => values.NODE_ENV !== 'production' || values.APP_ORIGIN, {
      path: ['APP_ORIGIN'],
      message: 'is required in production',
    })
    .safeParse(rawEnv);

  if (!result.success) {
    const problems = result.error.issues
      .map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`)
      .join('\n');
    throw new Error(`Invalid environment variables:\n${problems}`);
  }

  // On a computer of a developer the mock service works without any settings. In production
  // nothing is assumed: made-up numbers must not appear there by accident.
  const mockDefaults = result.data.NODE_ENV === 'development' ? LOCAL_MOCK_API : {};

  return Object.freeze({
    nodeEnv: result.data.NODE_ENV,
    port: result.data.PORT,
    logLevel: result.data.LOG_LEVEL,
    databaseUrl: result.data.DATABASE_URL,
    databasePoolMax: result.data.DATABASE_POOL_MAX,
    jwtSecret: result.data.JWT_SECRET,
    appOrigin: result.data.APP_ORIGIN ?? DEFAULT_APP_ORIGIN,
    trustProxyHops: result.data.TRUST_PROXY_HOPS,
    mockApi: {
      url: result.data.MOCK_API_URL ?? mockDefaults.url,
      apiKey: result.data.MOCK_API_KEY ?? mockDefaults.apiKey,
    },
    binom: {
      reportUrl: result.data.BINOM_REPORT_URL,
      apiKey: result.data.BINOM_API_KEY,
    },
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

import { existsSync } from 'node:fs';
import cron from 'node-cron';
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

const cronExpression = z
  .string()
  .refine((value) => cron.validate(value), 'must be a cron expression');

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
  // On Railway it is X-Real-IP. Without a proxy it must stay empty, see clientAddress.js
  CLIENT_IP_HEADER: optional(z.string().regex(/^[\w-]+$/, 'must be a name of a header')),

  // Buttons on the login page that let anyone look at made-up data, see demoService.js
  DEMO_LOGIN: z.enum(['true', 'false']).default('false'),

  // External systems. Without an address or a key the integration is "not configured".
  MOCK_API_URL: optional(z.url({ protocol: /^https?$/ })),
  MOCK_API_KEY: optional(z.string()),
  BINOM_REPORT_URL: optional(
    z.url({ protocol: /^https?$/ }).refine(isSafeForKeys, 'must start with https://'),
  ),
  BINOM_API_KEY: optional(z.string()),
  TELEGRAM_BOT_TOKEN: optional(
    z.string().regex(/^\d+:[\w-]+$/, 'must look like 123456:ABC-DEF'),
  ),
  // Changes only for tests or for an own Bot API server
  TELEGRAM_API_URL: z.url().refine(isSafeForKeys).default('https://api.telegram.org'),
  TELEGRAM_COOLDOWN_MINUTES: z.coerce.number().int().min(0).max(10_080).default(360),

  // Background jobs. All times are UTC.
  JOBS_ENABLED: z.enum(['true', 'false']).default('true'),
  ALERTS_CRON: cronExpression.default('*/5 * * * *'),
  CLEANUP_CRON: cronExpression.default('30 3 * * *'),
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
    clientIpHeader: result.data.CLIENT_IP_HEADER,
    isDemoEnabled: result.data.DEMO_LOGIN === 'true',
    mockApi: {
      url: result.data.MOCK_API_URL ?? mockDefaults.url,
      apiKey: result.data.MOCK_API_KEY ?? mockDefaults.apiKey,
    },
    binom: {
      reportUrl: result.data.BINOM_REPORT_URL,
      apiKey: result.data.BINOM_API_KEY,
    },
    telegram: {
      token: result.data.TELEGRAM_BOT_TOKEN,
      apiUrl: result.data.TELEGRAM_API_URL,
      cooldownMinutes: result.data.TELEGRAM_COOLDOWN_MINUTES,
    },
    jobs: {
      isEnabled: result.data.JOBS_ENABLED === 'true',
      alertsCron: result.data.ALERTS_CRON,
      cleanupCron: result.data.CLEANUP_CRON,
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

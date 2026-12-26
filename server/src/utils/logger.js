import { env } from '../config/env.js';

const LEVELS = { debug: 10, info: 20, error: 30, silent: 100 };

// Matches field names such as password, passwordHash, authorization, apiKey, botToken.
const SENSITIVE_FIELD =
  /password|secret|token|authorization|cookie|api_?key|database_?url/i;

/**
 * Prepares a value for the log: hides secrets and converts Error objects,
 * which JSON.stringify would otherwise turn into an empty {}.
 */
export function redact(value) {
  if (value instanceof Error) {
    return {
      name: value.name,
      message: value.message,
      code: value.code,
      stack: value.stack,
    };
  }

  if (Array.isArray(value)) {
    return value.map(redact);
  }

  if (value !== null && typeof value === 'object' && !(value instanceof Date)) {
    return Object.fromEntries(
      Object.entries(value).map(([key, fieldValue]) => [
        key,
        SENSITIVE_FIELD.test(key) ? '[REDACTED]' : redact(fieldValue),
      ]),
    );
  }

  return value;
}

function write(level, message, details = {}) {
  if (LEVELS[level] < LEVELS[env.logLevel]) {
    return;
  }

  const entry = {
    time: new Date().toISOString(),
    level,
    message,
    ...redact(details),
  };
  const stream = level === 'error' ? process.stderr : process.stdout;

  // One JSON object per line: easy to search in a terminal and in hosting logs.
  stream.write(`${JSON.stringify(entry)}\n`);
}

export const logger = {
  debug: (message, details) => write('debug', message, details),
  info: (message, details) => write('info', message, details),
  error: (message, details) => write('error', message, details),
};

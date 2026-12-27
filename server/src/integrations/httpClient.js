import { setTimeout as wait } from 'node:timers/promises';
import { ProviderError } from './ProviderError.js';

const TIMEOUT_MS = 10_000;
const MAX_ATTEMPTS = 3;
const FIRST_DELAY_MS = 500;
const MAX_DELAY_MS = 30_000;

/** Retry-After is either a number of seconds or a date. Returns milliseconds or null. */
export function parseRetryAfter(value, now = Date.now()) {
  if (!value) {
    return null;
  }
  if (/^\d+$/.test(value)) {
    return Number(value) * 1000;
  }
  const date = Date.parse(value);
  return Number.isNaN(date) ? null : Math.max(0, date - now);
}

/** About 0.5 s, 1 s, 2 s. The random part keeps many clients from returning together. */
function getBackoff(attempt) {
  return FIRST_DELAY_MS * 2 ** (attempt - 1) * (0.75 + Math.random() / 2);
}

/** An answer with an error status. canRetry: the same request may work a bit later. */
function toStatusError(status) {
  if (status === 429) {
    return new ProviderError('RATE_LIMITED', 'The provider received too many requests');
  }
  if (status >= 500) {
    return new ProviderError('PROVIDER_FAILED', `The provider answered ${status}`);
  }
  if (status === 401 || status === 403) {
    return new ProviderError('ACCESS_DENIED', 'The provider did not accept the key');
  }
  return new ProviderError('REQUEST_REJECTED', `The provider answered ${status}`);
}

/** fetch() itself failed: there was no complete answer. */
function toNetworkError(error, timeoutMs) {
  if (error.name === 'TimeoutError') {
    const seconds = Math.round(timeoutMs / 1000);
    return new ProviderError(
      'TIMEOUT',
      `The provider did not answer in ${seconds} seconds`,
      { cause: error },
    );
  }
  return new ProviderError('UNREACHABLE', 'The provider is not reachable', {
    cause: error,
  });
}

/** One attempt. Returns { data } or { error, canRetry, retryAfter }. */
async function attemptJson(url, { headers, signal, timeoutMs }) {
  const timeout = AbortSignal.timeout(timeoutMs);
  let text;

  try {
    const response = await fetch(url, {
      headers: { Accept: 'application/json', ...headers },
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
      // A redirect could carry the key to another address
      redirect: 'error',
    });
    if (!response.ok) {
      await response.body?.cancel();
      return {
        error: toStatusError(response.status),
        canRetry: response.status === 429 || response.status >= 500,
        retryAfter: parseRetryAfter(response.headers.get('Retry-After')),
      };
    }
    text = await response.text();
  } catch (error) {
    // The caller has stopped waiting, so there is no point in a retry
    if (signal?.aborted) {
      return {
        error: new ProviderError('TIMEOUT', 'Reading the data took too long'),
        canRetry: false,
      };
    }
    return { error: toNetworkError(error, timeoutMs), canRetry: true };
  }

  try {
    return { data: JSON.parse(text) };
  } catch {
    return {
      error: new ProviderError('INVALID_RESPONSE', 'The provider did not return JSON'),
      canRetry: false,
    };
  }
}

/**
 * GET with a time limit and a few retries. Only GET is safe to repeat blindly: reading
 * twice changes nothing on the other side.
 *
 * Retries only what can pass by itself: a broken connection, a timeout, 429 and 5xx.
 * A wrong key or address stays wrong, so those errors are returned at once.
 */
export async function getJson(url, { timeoutMs = TIMEOUT_MS, ...options } = {}) {
  for (let attempt = 1; ; attempt += 1) {
    const result = await attemptJson(url, { ...options, timeoutMs });
    if (!result.error) {
      return result.data;
    }

    const delay = result.retryAfter ?? getBackoff(attempt);
    // A provider that asks to wait for minutes gets its pause: the next scheduled run
    if (!result.canRetry || attempt === MAX_ATTEMPTS || delay > MAX_DELAY_MS) {
      throw result.error;
    }
    try {
      await wait(delay, undefined, { signal: options.signal });
    } catch {
      throw result.error;
    }
  }
}

/**
 * Checks that the answer has the promised fields. Without this check a missing "spend"
 * would silently become zero and turn a loss into a profit.
 */
export function parseResponse(schema, body) {
  const result = schema.safeParse(body);
  if (!result.success) {
    const { path } = result.error.issues[0];
    throw new ProviderError(
      'INVALID_RESPONSE',
      `The provider sent incomplete data: ${path.join('.') || 'unexpected format'}`,
    );
  }
  return result.data;
}

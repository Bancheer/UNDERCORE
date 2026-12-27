import { setTimeout as wait } from 'node:timers/promises';

const RETRY_AFTER_SECONDS = 2;

export function sendError(res, status, code, message) {
  res.status(status).json({ error: { code, message } });
}

/**
 * Spoils answers on purpose, to check how the main server copes with it.
 * With failureMode "none" it only waits for delayMs.
 */
export function simulateFailures({ delayMs, failureMode, failureRate }) {
  return async (req, res, next) => {
    if (delayMs > 0) {
      await wait(delayMs);
    }
    if (failureMode === 'none' || Math.random() >= failureRate) {
      next();
      return;
    }

    switch (failureMode) {
      case 'rate_limit':
        res.set('Retry-After', String(RETRY_AFTER_SECONDS));
        sendError(res, 429, 'RATE_LIMITED', 'Too many requests');
        break;
      case 'server_error':
        sendError(res, 500, 'INTERNAL_ERROR', 'Something went wrong');
        break;
      case 'downtime':
        // The connection breaks without any answer, as if the service was switched off
        req.socket.destroy();
        break;
      case 'incomplete':
        res.locals.isIncomplete = true;
        next();
        break;
    }
  };
}

/** A correct JSON document without some of the promised fields: JSON drops undefined. */
export function removeFields(row) {
  return { ...row, name: undefined, spend: undefined };
}

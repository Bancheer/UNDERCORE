import { AppError } from '../utils/AppError.js';
import { logger } from '../utils/logger.js';

// Network errors from Node.js. The driver passes them on when PostgreSQL is unreachable.
const CONNECTION_ERRORS = ['ECONNREFUSED', 'ECONNRESET', 'ENOTFOUND', 'ETIMEDOUT'];

/** Classes 08 and 57P of PostgreSQL codes also mean a lost or refused connection. */
function isDatabaseUnavailable({ code, message }) {
  return (
    CONNECTION_ERRORS.includes(code) ||
    /^(08|57P)/.test(code) ||
    // These two errors of the pg package have no code
    message === 'timeout exceeded when trying to connect' ||
    message === 'Connection terminated unexpectedly'
  );
}

/** Converts any error into an AppError that is safe to send to the client. */
function toAppError(error) {
  if (error instanceof AppError) {
    return error;
  }

  // These two come from express.json()
  if (error.type === 'entity.parse.failed') {
    return new AppError(400, 'INVALID_JSON', 'Request body contains invalid JSON');
  }
  if (error.type === 'entity.too.large') {
    return new AppError(413, 'PAYLOAD_TOO_LARGE', 'Request body is too large');
  }

  // Other client errors detected by Express, for example a malformed URL
  if (error.status >= 400 && error.status < 500) {
    return new AppError(
      error.status,
      'BAD_REQUEST',
      'The request could not be processed',
    );
  }

  // A UNIQUE rule of PostgreSQL. Services check names and emails first, so this happens
  // only when two people save the same value at the same moment.
  if (error.code === '23505') {
    return new AppError(409, 'CONFLICT', 'Such a record already exists');
  }

  if (isDatabaseUnavailable(error)) {
    return new AppError(503, 'DATABASE_UNAVAILABLE', 'The database is not available');
  }

  return new AppError(500, 'INTERNAL_ERROR', 'An unexpected error occurred');
}

/**
 * The single place where errors become HTTP responses.
 * Express recognises an error handler by its four parameters, so "next" must stay
 * in the list.
 */
export function errorHandler(error, req, res, next) {
  // The response has already started, so its status cannot change any more.
  // The default Express handler closes the connection.
  if (res.headersSent) {
    next(error);
    return;
  }

  const appError = toAppError(error);

  if (appError.statusCode >= 500) {
    // The full error goes to the server log only, never to the client.
    logger.error('Request failed', { requestId: req.id, error: error.cause ?? error });
  }

  res.status(appError.statusCode).json({
    success: false,
    // Without details the field is undefined, and JSON leaves it out
    error: { code: appError.code, message: appError.message, details: appError.details },
  });
}

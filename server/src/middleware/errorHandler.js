import { AppError } from '../utils/AppError.js';
import { logger } from '../utils/logger.js';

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
    error: { code: appError.code, message: appError.message },
  });
}

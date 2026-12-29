/**
 * An expected error that is safe to show to the client.
 * Every other error is treated as a bug and hidden behind a generic 500 response.
 *
 * options.details: [{ field, message }], tells which fields are incorrect
 * options.cause: the original error, goes only to the server log
 */
export class AppError extends Error {
  constructor(statusCode, code, message, { details, ...options } = {}) {
    super(message, options);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

export function notFoundError(name) {
  return new AppError(404, 'NOT_FOUND', `${name} was not found`);
}

/** We do not know who sends the request. */
export function unauthenticatedError() {
  return new AppError(401, 'UNAUTHENTICATED', 'Sign in to continue');
}

/** We know who it is, but this person may not do it. */
export function forbiddenError(message) {
  return new AppError(403, 'FORBIDDEN', message);
}

/** A visitor of the public demo tries to change something. */
export function demoReadOnlyError() {
  return new AppError(
    403,
    'DEMO_READ_ONLY',
    'This is a view-only demo, so nothing is changed',
  );
}

/** The request is correct, but the current state of the data does not allow it. */
export function conflictError(message) {
  return new AppError(409, 'CONFLICT', message);
}

export function validationError(details) {
  return new AppError(422, 'VALIDATION_ERROR', 'The request contains invalid data', {
    details,
  });
}

import { AppError } from '../utils/AppError.js';

/** Runs when no route has matched the request. */
export function notFound(req, res, next) {
  next(new AppError(404, 'NOT_FOUND', 'The requested resource was not found'));
}

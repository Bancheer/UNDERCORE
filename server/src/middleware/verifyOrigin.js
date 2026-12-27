import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

const SAFE_METHODS = ['GET', 'HEAD', 'OPTIONS'];

/**
 * Protection against CSRF: another site must not change data on behalf of our user.
 *
 * The browser attaches the cookie by itself, whoever wrote the page. But it also adds the
 * Origin header with the address of that page, and a page cannot fake it. A request
 * without Origin does not come from a page in a browser (Postman, curl), so there is no
 * victim whose cookie could be used.
 */
export function verifyOrigin(req, res, next) {
  const origin = req.get('Origin');

  if (!SAFE_METHODS.includes(req.method) && origin && origin !== env.appOrigin) {
    throw new AppError(403, 'INVALID_ORIGIN', 'Requests from this address are refused');
  }
  next();
}

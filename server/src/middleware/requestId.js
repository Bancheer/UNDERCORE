import { randomUUID } from 'node:crypto';

/** Gives every request a unique id, so one request can be found in the logs. */
export function requestId(req, res, next) {
  req.id = randomUUID();
  res.set('X-Request-Id', req.id);
  next();
}

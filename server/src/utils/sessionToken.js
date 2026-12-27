import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

// Named explicitly, so the token itself cannot choose a weaker way to be checked
const ALGORITHM = 'HS256';

const HOUR_SECONDS = 60 * 60;
export const SESSION_SECONDS = 12 * HOUR_SECONDS;
export const REMEMBERED_SESSION_SECONDS = 30 * 24 * HOUR_SECONDS;

/**
 * Creates a signed text that says who the user is. Anyone can read a JWT, so it holds no
 * private data. Nobody can change it without the secret: the signature would not match.
 */
export function createSessionToken({ id, tokenVersion }, { remember = false } = {}) {
  return jwt.sign({ version: tokenVersion, remember }, env.jwtSecret, {
    subject: String(id),
    algorithm: ALGORITHM,
    expiresIn: remember ? REMEMBERED_SESSION_SECONDS : SESSION_SECONDS,
  });
}

/** Returns the content of a token, or null if it is missing, changed or expired. */
export function readSessionToken(token) {
  try {
    const { sub, version, remember } = jwt.verify(token, env.jwtSecret, {
      algorithms: [ALGORITHM],
    });
    return { userId: Number(sub), version, remember };
  } catch {
    return null;
  }
}

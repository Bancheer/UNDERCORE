import { createHmac } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

// Named explicitly, so the token itself cannot choose a weaker way to be checked
const ALGORITHM = 'HS256';

const HOUR_SECONDS = 60 * 60;
export const SESSION_SECONDS = 12 * HOUR_SECONDS;
export const REMEMBERED_SESSION_SECONDS = 30 * 24 * HOUR_SECONDS;

/**
 * Numbers of users in the demo repeat the numbers of real users. With a key of its own a
 * demo token can never be taken for a token of a real person, whatever cookie it is in.
 */
const DEMO_SECRET = createHmac('sha256', env.jwtSecret).update('demo').digest('hex');

/**
 * Creates a signed text that says who the user is. Anyone can read a JWT, so it holds no
 * private data. Nobody can change it without the secret: the signature would not match.
 */
export function createSessionToken(
  { id, tokenVersion },
  { remember = false, isDemo = false } = {},
) {
  const secret = isDemo ? DEMO_SECRET : env.jwtSecret;
  return jwt.sign({ version: tokenVersion, remember }, secret, {
    subject: String(id),
    algorithm: ALGORITHM,
    expiresIn: remember ? REMEMBERED_SESSION_SECONDS : SESSION_SECONDS,
  });
}

/** Returns the content of a token, or null if it is missing, changed or expired. */
export function readSessionToken(token) {
  const session = verify(token, env.jwtSecret);
  if (session) {
    return { ...session, isDemo: false };
  }
  // After the demo is turned off, its old tokens stop working too
  const demoSession = env.isDemoEnabled && verify(token, DEMO_SECRET);
  return demoSession ? { ...demoSession, isDemo: true } : null;
}

function verify(token, secret) {
  try {
    const { sub, version, remember } = jwt.verify(token, secret, {
      algorithms: [ALGORITHM],
    });
    return { userId: Number(sub), version, remember };
  } catch {
    return null;
  }
}

import { env } from '../config/env.js';
import { createSessionToken, REMEMBERED_SESSION_SECONDS } from './sessionToken.js';

export const SESSION_COOKIE = 'undercore_session';

const COOKIE_OPTIONS = {
  httpOnly: true, // JavaScript on the page cannot read the cookie
  secure: env.nodeEnv === 'production', // only over HTTPS, which localhost does not have
  sameSite: 'lax', // other sites cannot attach it to POST, PATCH and DELETE requests
  path: '/',
};

/** Without maxAge the browser forgets the cookie when it is closed. */
export function setSessionCookie(res, user, { remember = false, isDemo = false }) {
  res.cookie(SESSION_COOKIE, createSessionToken(user, { remember, isDemo }), {
    ...COOKIE_OPTIONS,
    maxAge: remember ? REMEMBERED_SESSION_SECONDS * 1000 : undefined,
  });
}

/** The browser deletes a cookie only if the options are the same as when it was set. */
export function clearSessionCookie(res) {
  res.clearCookie(SESSION_COOKIE, COOKIE_OPTIONS);
}

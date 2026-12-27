import { findSessionUser } from '../repositories/userRepository.js';
import { forbiddenError, unauthenticatedError } from '../utils/AppError.js';
import { SESSION_COOKIE } from '../utils/sessionCookie.js';
import { readSessionToken } from '../utils/sessionToken.js';

/**
 * Finds out who sends the request and writes the person to req.user.
 *
 * The token only names the user. The role and the status come from the database every
 * time, so a deactivated person or a former administrator loses access at once, not when
 * the token expires.
 */
export async function requireAuth(req, res, next) {
  const session = readSessionToken(req.cookies[SESSION_COOKIE]);
  const user = session && (await findSessionUser(session.userId));

  // The version grows when the password changes, and all older tokens stop working
  if (!user?.isActive || user.tokenVersion !== session.version) {
    throw unauthenticatedError();
  }

  req.user = { id: user.id, fullName: user.fullName, email: user.email, role: user.role };
  req.session = session;
  // Private answers must not stay in the cache of the browser after signing out
  res.set('Cache-Control', 'no-store');
  next();
}

/** Lets only one role through. Must stand after requireAuth, which sets req.user. */
export function requireRole(role) {
  return (req, res, next) => {
    if (req.user.role !== role) {
      throw forbiddenError('You do not have access to this action');
    }
    next();
  };
}

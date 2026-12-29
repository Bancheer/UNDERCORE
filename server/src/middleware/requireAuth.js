import { runInDemo } from '../config/database.js';
import { findSessionUser } from '../repositories/userRepository.js';
import {
  demoReadOnlyError,
  forbiddenError,
  unauthenticatedError,
} from '../utils/AppError.js';
import { SESSION_COOKIE } from '../utils/sessionCookie.js';
import { readSessionToken } from '../utils/sessionToken.js';

const READING_METHODS = ['GET', 'HEAD'];

/**
 * Finds out who sends the request and writes the person to req.user.
 *
 * The token only names the user. The role and the status come from the database every
 * time, so a deactivated person or a former administrator loses access at once, not when
 * the token expires.
 *
 * For a visitor of the demo everything after this point, including the handler of the
 * route, reads the demo data. Changes are refused here, before any route sees them.
 */
export async function requireAuth(req, res, next) {
  const session = readSessionToken(req.cookies[SESSION_COOKIE]);

  if (!session?.isDemo) {
    await openSession(session, req, res, next);
    return;
  }
  if (!READING_METHODS.includes(req.method)) {
    throw demoReadOnlyError();
  }
  await runInDemo(() => openSession(session, req, res, next));
}

async function openSession(session, req, res, next) {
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

/** For reading that leaves the database, for example a request to a real tracker. */
export function refuseDemo(req, res, next) {
  if (req.session.isDemo) {
    throw demoReadOnlyError();
  }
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

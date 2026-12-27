import * as authService from '../services/authService.js';
import { sendSuccess } from '../utils/response.js';
import { clearSessionCookie, setSessionCookie } from '../utils/sessionCookie.js';

/** What the interface needs to know about the person who is signed in. */
function toProfile({ id, fullName, email, role }) {
  return { id, fullName, email, role };
}

/** The token goes only into the cookie. The body never contains it. */
export async function login(req, res) {
  const { remember, ...credentials } = req.valid.body;
  const user = await authService.login(credentials);

  setSessionCookie(res, user, { remember });
  sendSuccess(res, toProfile(user));
}

/** Works without a session too: signing out twice is not an error. */
export function logout(req, res) {
  clearSessionCookie(res);
  res.status(204).end();
}

export function getMe(req, res) {
  sendSuccess(res, toProfile(req.user));
}

export async function updateMe(req, res) {
  sendSuccess(res, toProfile(await authService.updateProfile(req.user, req.valid.body)));
}

export async function changePassword(req, res) {
  const user = await authService.changePassword(req.user, req.valid.body);

  // All old tokens have just stopped working, also the one of this browser
  setSessionCookie(res, user, { remember: req.session.remember });
  res.status(204).end();
}

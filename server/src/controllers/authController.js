import * as authService from '../services/authService.js';
import { isDemoReady, openDemo } from '../services/demoService.js';
import { getPreferences } from '../services/settingsService.js';
import { sendSuccess } from '../utils/response.js';
import { clearSessionCookie, setSessionCookie } from '../utils/sessionCookie.js';

/** What the interface needs to know about the person who is signed in. */
async function sendProfile(res, { id, fullName, email, role }, { isDemo } = {}) {
  const preferences = await getPreferences({ id });
  // For an ordinary user the field is undefined, and JSON leaves it out
  const demo = isDemo || undefined;
  sendSuccess(res, { id, fullName, email, role, preferences, isDemo: demo });
}

/** The token goes only into the cookie. The body never contains it. */
export async function login(req, res) {
  const { remember, ...credentials } = req.valid.body;
  const user = await authService.login(credentials);

  setSessionCookie(res, user, { remember });
  await sendProfile(res, user);
}

/** The login page asks whether to show the buttons of the demo. */
export function getDemo(req, res) {
  sendSuccess(res, { isAvailable: isDemoReady() });
}

export async function loginToDemo(req, res) {
  await openDemo(req.valid.body.role, async (user) => {
    setSessionCookie(res, user, { isDemo: true });
    await sendProfile(res, user, { isDemo: true });
  });
}

/** Works without a session too: signing out twice is not an error. */
export function logout(req, res) {
  clearSessionCookie(res);
  res.status(204).end();
}

export async function getMe(req, res) {
  await sendProfile(res, req.user, req.session);
}

export async function updateMe(req, res) {
  await sendProfile(res, await authService.updateProfile(req.user, req.valid.body));
}

export async function changePassword(req, res) {
  const user = await authService.changePassword(req.user, req.valid.body);

  // All old tokens have just stopped working, also the one of this browser
  setSessionCookie(res, user, { remember: req.session.remember });
  res.status(204).end();
}

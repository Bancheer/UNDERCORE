import { rebuildDemoSchema } from '../../database/demoSchema.js';
import { runInDemo } from '../config/database.js';
import { findDemoUser } from '../repositories/userRepository.js';
import { AppError } from '../utils/AppError.js';

/*
 * The public demo: a visitor presses a button on the login page and looks around as an
 * administrator or a media buyer, without a password. What keeps real data safe:
 * 1. The made-up data has its own schema, and connections of the demo see only it.
 * 2. These connections are read only, and requireAuth refuses every change even earlier.
 * 3. Demo sessions are signed with their own key, so they open nothing else.
 */

let isReady = false;

/** False when the demo is turned off and during the first second after a start. */
export function isDemoReady() {
  return isReady;
}

export async function refreshDemo() {
  const campaigns = await rebuildDemoSchema();
  isReady = true;
  return campaigns;
}

/** Calls work(user) with the demo user of this role. work() reads the demo data too. */
export async function openDemo(role, work) {
  if (!isReady) {
    throw new AppError(404, 'DEMO_UNAVAILABLE', 'The demo is not available');
  }
  await runInDemo(async () => work(await findDemoUser(role)));
}

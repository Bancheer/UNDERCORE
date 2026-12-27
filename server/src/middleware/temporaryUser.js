import { env } from '../config/env.js';
import { findFirstAdmin } from '../repositories/userRepository.js';
import { AppError } from '../utils/AppError.js';

const LOCAL_ADDRESSES = ['127.0.0.1', '::1', '::ffff:127.0.0.1'];

/**
 * NODE_ENV alone is not enough: if someone forgets to set it on a server, it means
 * "development". The address of the sender is a second, independent check.
 */
export function isLocalDevelopment(nodeEnv, remoteAddress) {
  return nodeEnv !== 'production' && LOCAL_ADDRESSES.includes(remoteAddress);
}

/**
 * TEMPORARY, replaced by real authentication in Phase 4. There is no login yet, so every
 * request is made on behalf of the first administrator. That is acceptable only on the
 * computer of the developer, all other requests are refused.
 */
export async function temporaryUser(req, res, next) {
  if (!isLocalDevelopment(env.nodeEnv, req.socket.remoteAddress)) {
    throw new AppError(403, 'FORBIDDEN', 'The API is available only on this computer');
  }

  req.user = await findFirstAdmin();

  if (!req.user) {
    throw new AppError(503, 'NO_USERS', 'There are no users yet. Run: npm run db:seed');
  }
  next();
}

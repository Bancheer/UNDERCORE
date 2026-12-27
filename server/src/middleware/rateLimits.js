import { ipKeyGenerator, rateLimit } from 'express-rate-limit';
import { AppError } from '../utils/AppError.js';
import { getClientAddress } from '../utils/clientAddress.js';

const WINDOW_MS = 15 * 60 * 1000;
const WRONG_PASSWORD_STATUSES = [401, 422];

/**
 * Counts wrong passwords and stops the sender after "limit" of them in 15 minutes.
 * The library also adds the Retry-After header. The counters live in the memory of this
 * process: a restart clears them, and two copies of the server count separately.
 */
function limitWrongPasswords(limit, keyGenerator) {
  return rateLimit({
    windowMs: WINDOW_MS,
    limit,
    keyGenerator,
    // The attempt is counted at once and taken back if the password was correct,
    // so many attempts sent at the same moment do not slip through
    skipSuccessfulRequests: true,
    requestWasSuccessful: (req, res) => !WRONG_PASSWORD_STATUSES.includes(res.statusCode),
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (req, res, next) =>
      next(
        new AppError(
          429,
          'TOO_MANY_ATTEMPTS',
          'Too many attempts. Try again in 15 minutes',
        ),
      ),
  });
}

/** One computer guesses the passwords of many accounts. */
const limitByAddress = limitWrongPasswords(50, (req) =>
  ipKeyGenerator(getClientAddress(req)),
);

/**
 * One computer guesses the password of one account. The address is a part of the key:
 * otherwise anyone could lock out a colleague by typing wrong passwords for them.
 */
const limitByAccount = limitWrongPasswords(
  5,
  (req) => `${ipKeyGenerator(getClientAddress(req))} ${req.valid.body.email}`,
);

export const limitLogin = [limitByAddress, limitByAccount];

/** Somebody sits down at an unlocked computer and guesses the current password. */
export const limitPasswordChange = limitWrongPasswords(5, (req) => String(req.user.id));

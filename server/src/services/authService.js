import { withTransaction } from '../config/database.js';
import { insertUserActivity } from '../repositories/activityLogRepository.js';
import * as userRepository from '../repositories/userRepository.js';
import { AppError, validationError } from '../utils/AppError.js';
import { hashPassword, isPasswordCorrect } from './passwords.js';

/** One text for every reason, so the answer does not tell which emails are registered. */
function invalidCredentialsError() {
  return new AppError(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect');
}

export async function login({ email, password }) {
  const credentials = await userRepository.findCredentials(email);
  const isCorrect = await isPasswordCorrect(password, credentials?.passwordHash);

  if (!isCorrect || !credentials.isActive) {
    throw invalidCredentialsError();
  }

  const user = await userRepository.recordLogin(credentials.id, credentials.passwordHash);
  if (!user) {
    throw invalidCredentialsError();
  }
  return user;
}

export async function updateProfile({ id }, { fullName }) {
  return withTransaction(async (client) => {
    const [before] = await userRepository.lockUsers(client, [id]);
    const after = await userRepository.updateUser(client, id, { fullName });

    if (before.fullName !== after.fullName) {
      await insertUserActivity(client, {
        userId: id,
        action: 'updated',
        user: after,
        details: { fields: ['fullName'] },
      });
    }
    return after;
  });
}

/** Signs the user out everywhere. The controller then opens a new session here. */
export async function changePassword({ id }, { currentPassword, newPassword }) {
  const passwordHash = await hashPassword(newPassword);

  return withTransaction(async (client) => {
    const [user] = await userRepository.lockUsers(client, [id]);

    // 422 and not 401: the session is fine, one field of the form is wrong
    if (!(await isPasswordCorrect(currentPassword, user.passwordHash))) {
      throw validationError([
        { field: 'currentPassword', message: 'The current password is incorrect' },
      ]);
    }

    const updated = await userRepository.updateUser(
      client,
      id,
      { passwordHash },
      { endSessions: true },
    );
    await insertUserActivity(client, {
      userId: id,
      action: 'changed password',
      user: updated,
    });
    return updated;
  });
}

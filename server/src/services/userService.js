import { withTransaction } from '../config/database.js';
import { insertUserActivity } from '../repositories/activityLogRepository.js';
import * as userRepository from '../repositories/userRepository.js';
import { conflictError, forbiddenError, notFoundError } from '../utils/AppError.js';
import { isAdmin } from './access.js';
import { hashPassword } from './passwords.js';

const EMAIL_TAKEN = 'A user with this email already exists';

export async function getUser(id) {
  const user = await userRepository.findUser(id);
  if (!user) {
    throw notFoundError('User');
  }
  return user;
}

/** admin is null when the account is created by a command and not by a person. */
export async function createUser(admin, { password, ...fields }) {
  const passwordHash = await hashPassword(password);

  return withTransaction(async (client) => {
    const user = await userRepository.insertUser(client, { ...fields, passwordHash });
    if (!user) {
      throw conflictError(EMAIL_TAKEN);
    }
    await insertUserActivity(client, {
      userId: admin?.id ?? null,
      action: 'created',
      user,
    });
    return user;
  });
}

/** Nobody can lock themselves out, so there is always at least one administrator. */
function assertNotLockingOneselfOut(changes) {
  if (changes.isActive === false) {
    throw conflictError('You cannot deactivate your own account');
  }
  if (changes.role === 'media_buyer') {
    throw conflictError('You cannot remove your own administrator role');
  }
  if (changes.password !== undefined) {
    throw conflictError('Change your own password in the settings');
  }
}

/** The name of the action for the activity log. */
function getAction(fields, after) {
  if (fields.length === 1 && fields[0] === 'isActive') {
    return after.isActive ? 'activated' : 'deactivated';
  }
  return 'updated';
}

export async function updateUser(admin, id, { password, ...input }) {
  if (id === admin.id) {
    assertNotLockingOneselfOut({ password, ...input });
  }
  const changes = { ...input };
  if (password !== undefined) {
    changes.passwordHash = await hashPassword(password);
  }

  return withTransaction(async (client) => {
    // The administrator is locked too. If two administrators deactivate each other at the
    // same moment, the second request waits here and then finds out that it is too late.
    const users = await userRepository.lockUsers(client, [admin.id, id]);
    const actor = users.find((user) => user.id === admin.id);
    const before = users.find((user) => user.id === id);

    if (!actor?.isActive || !isAdmin(actor)) {
      throw forbiddenError('You are no longer an administrator');
    }
    if (!before) {
      throw notFoundError('User');
    }
    if (changes.email && (await userRepository.isEmailTaken(client, changes.email, id))) {
      throw conflictError(EMAIL_TAKEN);
    }
    // Campaigns belong to media buyers only
    if (changes.role === 'admin' && before.role !== 'admin') {
      if (await userRepository.hasCampaigns(client, id)) {
        throw conflictError('Move the campaigns to another buyer first');
      }
    }

    const endSessions = password !== undefined || changes.isActive === false;
    const after = await userRepository.updateUser(client, id, changes, { endSessions });

    const fields = Object.keys(input).filter((field) => before[field] !== after[field]);
    if (password !== undefined) {
      fields.push('password'); // only the name of the field, never its value
    }
    if (fields.length > 0) {
      await insertUserActivity(client, {
        userId: admin.id,
        action: getAction(fields, after),
        user: after,
        details: { fields },
      });
    }
    return getPublicUser(after);
  });
}

function getPublicUser({ tokenVersion: _, ...user }) {
  return user;
}

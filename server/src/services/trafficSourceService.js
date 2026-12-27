import { withTransaction } from '../config/database.js';
import { insertSourceActivity } from '../repositories/activityLogRepository.js';
import * as sourceRepository from '../repositories/trafficSourceRepository.js';
import { conflictError, notFoundError } from '../utils/AppError.js';

const NAME_TAKEN = 'A source with this name already exists';

function toResponse({ id, name, archivedAt }) {
  return { id, name, status: archivedAt ? 'archived' : 'active' };
}

async function lockSource(client, id) {
  const source = await sourceRepository.lockTrafficSource(client, id);
  if (!source) {
    throw notFoundError('Traffic source');
  }
  return source;
}

export async function createSource(admin, { name }) {
  return withTransaction(async (client) => {
    const source = await sourceRepository.insertTrafficSource(client, name);
    if (!source) {
      throw conflictError(NAME_TAKEN);
    }
    await insertSourceActivity(client, { userId: admin.id, action: 'created', source });
    return toResponse(source);
  });
}

export async function renameSource(admin, id, { name }) {
  return withTransaction(async (client) => {
    const before = await lockSource(client, id);
    if (before.name === name) {
      return toResponse(before);
    }
    if (await sourceRepository.isSourceNameTaken(client, name, id)) {
      throw conflictError(NAME_TAKEN);
    }

    const source = await sourceRepository.renameTrafficSource(client, id, name);
    await insertSourceActivity(client, {
      userId: admin.id,
      action: 'updated',
      source,
      details: { fields: ['name'] },
    });
    return toResponse(source);
  });
}

/**
 * Archives or restores. Campaigns of an archived source keep working, but the source
 * cannot be chosen for new ones. Repeating the same action changes nothing.
 */
export async function setSourceArchived(admin, id, isArchived) {
  return withTransaction(async (client) => {
    const before = await lockSource(client, id);
    if (Boolean(before.archivedAt) === isArchived) {
      return toResponse(before);
    }

    const source = await sourceRepository.setSourceArchived(client, id, isArchived);
    await insertSourceActivity(client, {
      userId: admin.id,
      action: isArchived ? 'archived' : 'restored',
      source,
    });
    return toResponse(source);
  });
}

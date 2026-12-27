import { listActivity as findActivity } from '../repositories/activityLogRepository.js';
import { getOwnerId } from '../services/access.js';
import { sendSuccess } from '../utils/response.js';

/** Reading the log has no business rules besides access, so there is no service. */
export async function listActivity(req, res) {
  const { page, limit, ...filters } = req.valid.query;
  const { rows, total } = await findActivity({
    ...filters,
    ownerId: getOwnerId(req.user),
    limit,
    offset: (page - 1) * limit,
  });
  sendSuccess(res, rows, { meta: { page, limit, total } });
}

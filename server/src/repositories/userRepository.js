import { pool } from '../config/database.js';

export async function findUserById(client, id) {
  const { rows } = await client.query(
    'SELECT id, role, is_active AS "isActive" FROM users WHERE id = $1',
    [id],
  );
  return rows[0];
}

/** TEMPORARY, needed by middleware/temporaryUser.js until Phase 4. */
export async function findFirstAdmin() {
  const { rows } = await pool.query(
    `SELECT id, full_name AS "fullName", role
     FROM users
     WHERE role = 'admin' AND is_active
     ORDER BY id
     LIMIT 1`,
  );
  return rows[0];
}

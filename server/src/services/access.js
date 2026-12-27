/*
 * Who may see what. An administrator works with all campaigns, a media buyer only with
 * campaigns assigned to them. Every rule about it is based on these functions.
 */

export function isAdmin(user) {
  return user.role === 'admin';
}

/** For lists: null means "campaigns of everyone", a number means "only of this user". */
export function getOwnerId(user) {
  return isAdmin(user) ? null : user.id;
}

/** For one record: may this user work with something that belongs to ownerId? */
export function canAccess(user, ownerId) {
  return isAdmin(user) || ownerId === user.id;
}

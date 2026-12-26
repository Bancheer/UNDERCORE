export const USER_ROLES = [
  { value: 'admin', label: 'Administrator' },
  { value: 'media_buyer', label: 'Media buyer' },
];

export function getRoleLabel(role) {
  return USER_ROLES.find((item) => item.value === role)?.label ?? role;
}

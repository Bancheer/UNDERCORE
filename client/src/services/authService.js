import { apiGet, apiPatch, apiPost } from './apiClient.js';

/** Throws an ApiError with the code UNAUTHENTICATED when nobody is signed in. */
export function getCurrentUser(options) {
  return apiGet('/auth/me', options);
}

export function login({ email, password, remember }) {
  return apiPost('/auth/login', { email, password, remember });
}

/** { isAvailable }: whether this server has the public demo. */
export function getDemoStatus() {
  return apiGet('/auth/demo');
}

/** Opens made-up data for viewing. role: admin | media_buyer */
export function loginToDemo(role) {
  return apiPost('/auth/demo', { role });
}

export function logout() {
  return apiPost('/auth/logout');
}

export function updateProfile({ fullName }) {
  return apiPatch('/auth/me', { fullName });
}

export function changePassword({ currentPassword, newPassword }) {
  return apiPatch('/auth/password', { currentPassword, newPassword });
}

/** changes: { theme, timezone, defaultDateRange }, any of them. */
export function updatePreferences(changes) {
  return apiPatch('/settings/preferences', changes);
}

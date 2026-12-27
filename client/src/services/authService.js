import { setDemoUser } from '../mocks/demoStore.js';
import { apiGet, apiPatch, apiPost } from './apiClient.js';

/*
 * Real accounts from the backend. Pages still show demo data until Phase 5, and
 * setDemoUser() tells that data who is looking at it.
 */

/** Throws an ApiError with the code UNAUTHENTICATED when nobody is signed in. */
export async function getCurrentUser(options) {
  const user = await apiGet('/auth/me', options);
  setDemoUser(user);
  return user;
}

export async function login({ email, password, remember }) {
  const user = await apiPost('/auth/login', { email, password, remember });
  setDemoUser(user);
  return user;
}

export function logout() {
  return apiPost('/auth/logout');
}

export async function updateProfile({ fullName }) {
  const user = await apiPatch('/auth/me', { fullName });
  setDemoUser(user);
  return user;
}

export function changePassword({ currentPassword, newPassword }) {
  return apiPatch('/auth/password', { currentPassword, newPassword });
}

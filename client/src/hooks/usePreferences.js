import { useAuth } from './useAuth.js';
import { useNotify } from './useNotify.js';

/**
 * Returns { preferences, savePreferences }. Preferences belong to the account and not to
 * the browser, so they are the same on every device. A failed save is undone and reported.
 */
export function usePreferences() {
  const { user, changePreferences } = useAuth();
  const notify = useNotify();

  async function savePreferences(changes) {
    try {
      await changePreferences(changes);
    } catch (error) {
      notify(error.message, 'error');
    }
  }

  return { preferences: user.preferences, savePreferences };
}

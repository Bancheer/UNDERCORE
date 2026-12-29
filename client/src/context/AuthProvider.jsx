import { useEffect, useState } from 'react';
import { onSessionEnd } from '../services/apiClient.js';
import {
  getCurrentUser,
  login,
  loginToDemo,
  logout,
  updatePreferences,
} from '../services/authService.js';
import { setTimeZone } from '../utils/format.js';
import { AuthContext } from './AuthContext.js';

const THEME_STORAGE_KEY = 'undercore.theme';
const LOADING = { status: 'loading', user: null };
const SIGNED_OUT = { status: 'signedOut', user: null };

/** The theme of the last user here, for the moments when nobody is signed in yet. */
function readSavedTheme() {
  return localStorage.getItem(THEME_STORAGE_KEY) === 'light' ? 'light' : 'dark';
}

/**
 * Knows who is signed in. JavaScript cannot read the session cookie, so after opening the
 * page the only way to find out is to ask the server.
 *
 * status: loading | signedIn | signedOut | error (the server did not answer)
 */
export function AuthProvider({ children }) {
  const [session, setSession] = useState(LOADING);
  const [requestNumber, setRequestNumber] = useState(0);
  const theme = session.user?.preferences.theme ?? readSavedTheme();

  useEffect(() => {
    // themes.css reacts to this attribute on the <html> element.
    document.documentElement.dataset.theme = theme;
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  }, [theme]);

  useEffect(() => {
    const controller = new AbortController();

    async function loadUser() {
      try {
        const user = await getCurrentUser({ signal: controller.signal });
        setUser(user);
      } catch (error) {
        if (controller.signal.aborted) {
          return;
        }
        // A server that is down does not mean that the person has signed out
        setSession(
          error.code === 'UNAUTHENTICATED'
            ? SIGNED_OUT
            : { status: 'error', user: null, error },
        );
      }
    }

    loadUser();
    return () => controller.abort();
  }, [requestNumber]);

  useEffect(() => {
    onSessionEnd(() =>
      setSession((current) =>
        current.status === 'signedIn' ? { ...SIGNED_OUT, isExpired: true } : current,
      ),
    );
    return () => onSessionEnd(() => {});
  }, []);

  function reload() {
    setSession(LOADING);
    setRequestNumber((current) => current + 1);
  }

  function setUser(user) {
    setTimeZone(user.preferences.timezone);
    setSession({ status: 'signedIn', user });
  }

  function applyPreferences(preferences) {
    setTimeZone(preferences.timezone);
    // The session can end while a request is on its way. It must not come back to life.
    setSession((current) =>
      current.user ? { ...current, user: { ...current.user, preferences } } : current,
    );
  }

  /** Shows the change at once, without waiting for the server, and undoes it on an error. */
  async function changePreferences(changes) {
    const previous = session.user.preferences;
    applyPreferences({ ...previous, ...changes });
    if (session.user.isDemo) {
      return; // the server saves nothing in the demo, the choice lives until a reload
    }
    try {
      await updatePreferences(changes);
    } catch (error) {
      applyPreferences(previous);
      throw error;
    }
  }

  async function signIn(credentials) {
    setUser(await login(credentials));
  }

  async function signInToDemo(role) {
    setUser(await loginToDemo(role));
  }

  async function signOut() {
    await logout();
    setSession({ ...SIGNED_OUT, isByChoice: true });
  }

  return (
    <AuthContext
      value={{
        ...session,
        signIn,
        signInToDemo,
        signOut,
        reload,
        setUser,
        changePreferences,
      }}
    >
      {children}
    </AuthContext>
  );
}

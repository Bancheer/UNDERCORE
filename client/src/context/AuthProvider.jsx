import { useEffect, useState } from 'react';
import { onSessionEnd } from '../services/apiClient.js';
import { getCurrentUser, login, logout } from '../services/authService.js';
import { AuthContext } from './AuthContext.js';

const LOADING = { status: 'loading', user: null };
const SIGNED_OUT = { status: 'signedOut', user: null };

/**
 * Knows who is signed in. JavaScript cannot read the session cookie, so after opening the
 * page the only way to find out is to ask the server.
 *
 * status: loading | signedIn | signedOut | error (the server did not answer)
 */
export function AuthProvider({ children }) {
  const [session, setSession] = useState(LOADING);
  const [requestNumber, setRequestNumber] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    async function loadUser() {
      try {
        const user = await getCurrentUser({ signal: controller.signal });
        setSession({ status: 'signedIn', user });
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
    setSession({ status: 'signedIn', user });
  }

  async function signIn(credentials) {
    setUser(await login(credentials));
  }

  async function signOut() {
    await logout();
    setSession({ ...SIGNED_OUT, isByChoice: true });
  }

  return (
    <AuthContext value={{ ...session, signIn, signOut, reload, setUser }}>
      {children}
    </AuthContext>
  );
}

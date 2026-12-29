import { createContext } from 'react';

/**
 * Value: { status, user, isExpired, signIn, signInToDemo, signOut, reload, setUser,
 * changePreferences }.
 * See useAuth().
 */
export const AuthContext = createContext(null);

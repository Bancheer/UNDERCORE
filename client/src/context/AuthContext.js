import { createContext } from 'react';

/** Value: { status, user, isExpired, signIn, signOut, reload, setUser }. See useAuth(). */
export const AuthContext = createContext(null);

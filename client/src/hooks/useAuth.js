import { use } from 'react';
import { AuthContext } from '../context/AuthContext.js';

/** Returns { status, user, signIn, signOut, reload, setUser, changePreferences }. */
export function useAuth() {
  const context = use(AuthContext);

  if (context === null) {
    throw new Error('useAuth must be used inside AuthProvider');
  }

  return context;
}

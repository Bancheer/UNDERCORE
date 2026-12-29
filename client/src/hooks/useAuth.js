import { use } from 'react';
import { AuthContext } from '../context/AuthContext.js';

/** Returns the value described in AuthContext.js. */
export function useAuth() {
  const context = use(AuthContext);

  if (context === null) {
    throw new Error('useAuth must be used inside AuthProvider');
  }

  return context;
}

import { use } from 'react';
import { ThemeContext } from '../context/ThemeContext.js';

/** Returns { theme, toggleTheme }. */
export function useTheme() {
  const context = use(ThemeContext);

  if (context === null) {
    throw new Error('useTheme must be used inside ThemeProvider');
  }

  return context;
}

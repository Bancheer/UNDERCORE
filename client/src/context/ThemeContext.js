import { createContext } from 'react';

/** Value: { theme, toggleTheme }. ThemeProvider supplies it, useTheme() reads it. */
export const ThemeContext = createContext(null);

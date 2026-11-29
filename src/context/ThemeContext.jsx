import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';

const THEME_STORAGE_KEY = 'ke-theme';
const VALID_CHOICES = new Set(['light', 'dark', 'system']);

const ThemeContext = createContext({
  themeChoice: 'system',
  resolvedTheme: 'light',
  setThemeChoice: () => {},
});

function getSystemTheme() {
  if (typeof window === 'undefined' || !window.matchMedia) return 'light';
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function getStoredChoice() {
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    return VALID_CHOICES.has(raw) ? raw : 'system';
  } catch {
    return 'system';
  }
}

export function resolveThemeChoice(choice) {
  if (choice === 'light' || choice === 'dark') return choice;
  return getSystemTheme();
}

export function applyThemeToDocument(choice) {
  const resolved = resolveThemeChoice(choice);
  if (typeof document !== 'undefined') {
    const root = document.documentElement;
    root.setAttribute('data-theme', resolved);
    root.classList.toggle('dark', resolved === 'dark');
    root.classList.toggle('light', resolved === 'light');
  }
  return resolved;
}

export function ThemeProvider({ children }) {
  const [themeChoice, setThemeChoiceState] = useState(() => getStoredChoice());
  const [resolvedTheme, setResolvedTheme] = useState(() => resolveThemeChoice(getStoredChoice()));

  const syncTheme = useCallback((choice) => {
    const validChoice = VALID_CHOICES.has(choice) ? choice : 'system';
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, validChoice);
    } catch {
      // Ignore storage errors in restricted contexts
    }
    const resolved = applyThemeToDocument(validChoice);
    setThemeChoiceState(validChoice);
    setResolvedTheme(resolved);
  }, []);

  // Apply on mount and keep in sync with OS preference when in 'system' mode
  useEffect(() => {
    setResolvedTheme(applyThemeToDocument(themeChoice));

    if (!window.matchMedia) return undefined;
    const media = window.matchMedia('(prefers-color-scheme: dark)');

    const handleSystemChange = () => {
      if (themeChoice === 'system') {
        setResolvedTheme(applyThemeToDocument('system'));
      }
    };

    media.addEventListener('change', handleSystemChange);
    return () => media.removeEventListener('change', handleSystemChange);
  }, [themeChoice]);

  // Cross-tab synchronization
  useEffect(() => {
    const handleStorage = (e) => {
      if (e.key === THEME_STORAGE_KEY) {
        const nextChoice = VALID_CHOICES.has(e.newValue) ? e.newValue : 'system';
        setThemeChoiceState(nextChoice);
        setResolvedTheme(applyThemeToDocument(nextChoice));
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  return (
    <ThemeContext.Provider
      value={{
        themeChoice,
        resolvedTheme,
        setThemeChoice: syncTheme,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}

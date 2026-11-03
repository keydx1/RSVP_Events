import { create } from 'zustand';
import { THEME_STORAGE_KEY } from '@/lib/constants';

export type Theme = 'light' | 'dark';

/**
 * The initial value is read back from <html>, because the inline guard in
 * index.html has already decided it before first paint. Reading it here keeps
 * React state and the DOM in agreement and avoids a second flash.
 */
function initialTheme(): Theme {
  if (typeof document === 'undefined') return 'light';
  if (document.documentElement.getAttribute('data-theme') === 'dark') return 'dark';

  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY);
    if (stored === 'dark' || stored === 'light') return stored;
  } catch {
    /* blocked storage */
  }

  return typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-color-scheme: dark)').matches
    ? 'dark'
    : 'light';
}

function applyTheme(theme: Theme): void {
  if (typeof document === 'undefined') return;

  if (theme === 'dark') {
    document.documentElement.setAttribute('data-theme', 'dark');
  } else {
    // Light is the default and carries no attribute.
    document.documentElement.removeAttribute('data-theme');
  }

  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    /* blocked storage */
  }
}

interface ThemeState {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  toggle: () => void;
}

export const useThemeStore = create<ThemeState>((set, get) => ({
  theme: initialTheme(),
  setTheme: (theme) => {
    applyTheme(theme);
    set({ theme });
  },
  toggle: () => {
    const next: Theme = get().theme === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    set({ theme: next });
  },
}));

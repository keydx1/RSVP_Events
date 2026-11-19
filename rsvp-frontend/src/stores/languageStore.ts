import { create } from 'zustand';

export const LANGUAGE_STORAGE_KEY = 'ds-language';

/** Languages written right to left — the document direction follows them. */
const RTL_LANGUAGES = new Set(['ar', 'he', 'fa', 'ur', 'yi', 'ps', 'sd', 'ug']);

function initialLanguage(): string {
  try {
    const stored = localStorage.getItem(LANGUAGE_STORAGE_KEY);
    if (stored) return stored;
  } catch {
    /* blocked storage */
  }

  return 'en';
}

function applyLanguage(code: string): void {
  if (typeof document === 'undefined') return;

  document.documentElement.lang = code;
  document.documentElement.dir = RTL_LANGUAGES.has(code) ? 'rtl' : 'ltr';

  try {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, code);
  } catch {
    /* blocked storage */
  }
}

interface LanguageState {
  language: string;
  setLanguage: (code: string) => void;
}

/**
 * The language the auth screens are shown in. English is the source copy, so
 * `en` needs no translation call at all.
 */
export const useLanguageStore = create<LanguageState>((set) => ({
  language: initialLanguage(),
  setLanguage: (code) => {
    applyLanguage(code);
    set({ language: code });
  },
}));

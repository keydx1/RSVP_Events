import { beforeEach, describe, expect, it, vi } from 'vitest';
import { THEME_STORAGE_KEY } from '@/lib/constants';

const storedTheme = () => localStorage.getItem(THEME_STORAGE_KEY);
const htmlTheme = () => document.documentElement.getAttribute('data-theme');

/** Re-import the store so its module-load initialiser runs afresh. */
async function freshStore() {
  vi.resetModules();
  return import('./themeStore');
}

beforeEach(() => {
  vi.resetModules();
  localStorage.clear();
  document.documentElement.removeAttribute('data-theme');
});

describe('theme storage contract', () => {
  it('stores the theme under the key the index.html guard reads', () => {
    // index.html is parsed as text in themeGuard.test.ts; this pins the value.
    expect(THEME_STORAGE_KEY).toBe('ds-theme');
  });
});

describe('initial theme', () => {
  it('adopts the theme the no-FOUC guard already applied to <html>', async () => {
    document.documentElement.setAttribute('data-theme', 'dark');
    const { useThemeStore } = await freshStore();

    expect(useThemeStore.getState().theme).toBe('dark');
  });

  it('falls back to the stored preference when <html> has no attribute', async () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'dark');
    const { useThemeStore } = await freshStore();

    expect(useThemeStore.getState().theme).toBe('dark');
  });

  it('defaults to light when nothing is stored and the OS prefers light', async () => {
    const { useThemeStore } = await freshStore();

    expect(useThemeStore.getState().theme).toBe('light');
  });

  it('ignores a junk stored value', async () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'chartreuse');
    const { useThemeStore } = await freshStore();

    expect(useThemeStore.getState().theme).toBe('light');
  });

  it('follows the OS preference when there is no stored choice', async () => {
    const original = window.matchMedia;
    window.matchMedia = ((query: string) => ({
      matches: query.includes('dark'),
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })) as unknown as typeof window.matchMedia;

    try {
      const { useThemeStore } = await freshStore();
      expect(useThemeStore.getState().theme).toBe('dark');
    } finally {
      window.matchMedia = original;
    }
  });
});

describe('setTheme / toggle', () => {
  it('puts data-theme="dark" on <html> and persists it', async () => {
    const { useThemeStore } = await freshStore();

    useThemeStore.getState().setTheme('dark');

    expect(htmlTheme()).toBe('dark');
    expect(storedTheme()).toBe('dark');
    expect(useThemeStore.getState().theme).toBe('dark');
  });

  it('removes the attribute for light, since light is the default', async () => {
    const { useThemeStore } = await freshStore();
    useThemeStore.getState().setTheme('dark');

    useThemeStore.getState().setTheme('light');

    expect(htmlTheme()).toBeNull();
    expect(storedTheme()).toBe('light');
  });

  it('round-trips on toggle', async () => {
    const { useThemeStore } = await freshStore();

    useThemeStore.getState().toggle();
    expect(useThemeStore.getState().theme).toBe('dark');
    expect(htmlTheme()).toBe('dark');

    useThemeStore.getState().toggle();
    expect(useThemeStore.getState().theme).toBe('light');
    expect(htmlTheme()).toBeNull();
  });

  it('survives a reload: the next boot reads the persisted choice', async () => {
    const first = await freshStore();
    first.useThemeStore.getState().setTheme('dark');
    // A reload starts from the guard's <html> attribute.
    document.documentElement.setAttribute('data-theme', 'dark');

    const second = await freshStore();

    expect(second.useThemeStore.getState().theme).toBe('dark');
  });

  it('does not throw when localStorage is blocked', async () => {
    const { useThemeStore } = await freshStore();
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });

    try {
      expect(() => useThemeStore.getState().setTheme('dark')).not.toThrow();
      expect(htmlTheme()).toBe('dark');
    } finally {
      spy.mockRestore();
    }
  });
});

import { useThemeStore } from '@/stores/themeStore';

export function useTheme() {
  const theme = useThemeStore((s) => s.theme);
  const setTheme = useThemeStore((s) => s.setTheme);
  const toggle = useThemeStore((s) => s.toggle);

  return { theme, setTheme, toggle, isDark: theme === 'dark' };
}

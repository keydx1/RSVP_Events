import { Moon, Sun } from 'lucide-react';
import { useTheme } from '@/hooks/useTheme';
import { cn } from '@/components/ui/cn';

/**
 * One icon button, in the top bar of every role (admin, organizer, guest).
 * Both icons stay mounted and cross-fade, so the button never changes width and
 * the label announces where the click goes rather than the current state.
 */
export function ThemeToggle({ className, showLabel = false }: { className?: string; showLabel?: boolean }) {
  const { isDark, toggle } = useTheme();
  const label = isDark ? 'Switch to light mode' : 'Switch to dark mode';

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={label}
      aria-pressed={isDark}
      title={label}
      className={cn('rsvp-icon-button group', showLabel && 'w-auto gap-2 px-3', className)}
    >
      <span className="relative grid h-[18px] w-[18px] shrink-0 place-items-center">
        <Sun
          size={17}
          aria-hidden="true"
          className={cn(
            'absolute transition-all duration-300 ease-out',
            isDark ? 'scale-100 rotate-0 opacity-100' : 'scale-50 -rotate-90 opacity-0',
          )}
        />
        <Moon
          size={17}
          aria-hidden="true"
          className={cn(
            'absolute transition-all duration-300 ease-out',
            isDark ? 'scale-50 rotate-90 opacity-0' : 'scale-100 rotate-0 opacity-100',
          )}
        />
      </span>
      {showLabel && <span>{isDark ? 'Light mode' : 'Dark mode'}</span>}
    </button>
  );
}

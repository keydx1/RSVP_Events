import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { cn } from './cn';
import { Spinner } from './Spinner';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'info' | 'highlight';
type Size = 'sm' | 'md' | 'lg';

/*
 * Contrast rules from §3.2:
 *  - light: solid accents use the DEEPER shade with white text (>= 4.5:1)
 *  - dark:  bright accents use --on-accent (near-black), which measures 7.77:1
 * Never a mid-tone accent with white text.
 */
const VARIANTS: Record<Variant, string> = {
  primary:
    'bg-primary text-[color:var(--on-accent)] hover:opacity-90 dark:bg-primary-strong',
  secondary:
    'bg-surface text-ink border border-line hover:border-muted',
  ghost: 'bg-transparent text-ink hover:bg-surface',
  danger: 'bg-danger text-white hover:opacity-90 dark:text-[color:var(--bg)]',
  info: 'bg-info text-white hover:opacity-90 dark:text-[color:var(--bg)]',
  highlight: 'bg-highlight text-white hover:opacity-90 dark:text-[color:var(--bg)]',
};

const SIZES: Record<Size, string> = {
  sm: 'text-sm px-3 py-1.5 gap-1.5',
  md: 'text-sm px-4 py-2.5 gap-2',
  lg: 'text-base px-5 py-3 gap-2',
};

interface BaseProps {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  icon?: ReactNode;
  fullWidth?: boolean;
  className?: string;
  children?: ReactNode;
}

type ButtonProps = BaseProps & ButtonHTMLAttributes<HTMLButtonElement>;

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  icon,
  fullWidth = false,
  className,
  children,
  disabled,
  type = 'button',
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      // Loading also disables, so a double submit is impossible.
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(
        'inline-flex items-center justify-center rounded-[var(--radius-sm)] font-semibold transition',
        'disabled:cursor-not-allowed disabled:opacity-60',
        VARIANTS[variant],
        SIZES[size],
        fullWidth && 'w-full',
        className,
      )}
      {...rest}
    >
      {loading ? <Spinner size="sm" /> : icon}
      {children}
    </button>
  );
}

interface LinkButtonProps extends BaseProps {
  to: string;
}

export function LinkButton({
  to,
  variant = 'primary',
  size = 'md',
  icon,
  fullWidth = false,
  className,
  children,
}: LinkButtonProps) {
  return (
    <Link
      to={to}
      className={cn(
        'inline-flex items-center justify-center rounded-[var(--radius-sm)] font-semibold transition',
        VARIANTS[variant],
        SIZES[size],
        fullWidth && 'w-full',
        className,
      )}
    >
      {icon}
      {children}
    </Link>
  );
}

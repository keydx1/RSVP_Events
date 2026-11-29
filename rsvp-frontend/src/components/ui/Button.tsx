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
/*
 * One shape for every button, icon + label or label alone: a soft lift on
 * hover, a press on click, and a visible focus ring for keyboard users.
 */
const BASE =
  'inline-flex min-h-10 items-center justify-center rounded-[var(--radius-sm)] font-semibold whitespace-nowrap sm:min-h-0 ' +
  'transition-[background-color,border-color,color,box-shadow,transform] duration-150 ' +
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-strong/60 ' +
  'focus-visible:ring-offset-2 focus-visible:ring-offset-bg ' +
  'active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-60 disabled:shadow-none ' +
  '[&>svg]:shrink-0';

const VARIANTS: Record<Variant, string> = {
  primary:
    'bg-primary text-[color:var(--on-accent)] shadow-[0_1px_2px_rgba(25,30,26,0.10)] ' +
    'hover:-translate-y-px hover:opacity-95 hover:shadow-[0_8px_20px_-12px_rgba(14,123,84,0.65)] ' +
    'dark:bg-primary-strong',
  secondary:
    'border border-line bg-surface text-ink shadow-[var(--shadow-sm)] ' +
    'hover:-translate-y-px hover:border-primary-strong/45 hover:bg-primary-tint hover:text-primary-strong ' +
    'hover:shadow-[0_8px_20px_-14px_rgba(14,123,84,0.5)]',
  ghost: 'bg-transparent text-ink hover:bg-surface hover:text-primary-strong',
  danger:
    'bg-danger text-white shadow-[var(--shadow-sm)] hover:-translate-y-px hover:opacity-95 dark:text-[color:var(--bg)]',
  info:
    'bg-info text-white shadow-[var(--shadow-sm)] hover:-translate-y-px hover:opacity-95 dark:text-[color:var(--bg)]',
  highlight:
    'bg-highlight text-white shadow-[var(--shadow-sm)] hover:-translate-y-px hover:opacity-95 dark:text-[color:var(--bg)]',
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
        BASE,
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

interface ExternalLinkButtonProps extends BaseProps {
  href: string;
  /** Ask the browser to save the response instead of opening it. */
  download?: boolean | string;
  /** Open in a new tab (e.g. to view a PDF before saving it). */
  newTab?: boolean;
}

/**
 * A real `<a href>` for API endpoints that return a file (PDF, .ics, CSV).
 * React Router's Link would intercept the click and render the SPA's 404
 * instead of letting the browser download the response.
 */
export function ExternalLinkButton({
  href,
  download = false,
  newTab = false,
  variant = 'primary',
  size = 'md',
  icon,
  fullWidth = false,
  className,
  children,
}: ExternalLinkButtonProps) {
  return (
    <a
      href={href}
      download={download || undefined}
      target={newTab ? '_blank' : undefined}
      rel={newTab ? 'noreferrer' : undefined}
      className={cn(
        BASE,
        VARIANTS[variant],
        SIZES[size],
        fullWidth && 'w-full',
        className,
      )}
    >
      {icon}
      {children}
    </a>
  );
}

interface LinkButtonProps extends BaseProps {
  to: string;
  ariaLabel?: string;
  title?: string;
}

export function LinkButton({
  to,
  variant = 'primary',
  size = 'md',
  icon,
  fullWidth = false,
  className,
  ariaLabel,
  title,
  children,
}: LinkButtonProps) {
  return (
    <Link
      to={to}
      aria-label={ariaLabel}
      title={title}
      className={cn(
        BASE,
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

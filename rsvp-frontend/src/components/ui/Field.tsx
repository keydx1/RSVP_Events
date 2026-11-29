import { useId, type ReactNode } from 'react';
import { cn } from './cn';

interface FieldProps {
  label: string;
  /** Optional glyph shown before the label text. */
  icon?: ReactNode;
  /** Show the icon alone; the label becomes a tooltip and screen-reader text. */
  iconOnly?: boolean;
  error?: string | null;
  hint?: ReactNode;
  required?: boolean;
  className?: string;
  /** Render-prop so the control receives the generated ids and aria state. */
  children: (ids: {
    id: string;
    'aria-invalid': boolean;
    'aria-describedby': string | undefined;
  }) => ReactNode;
}

export function Field({
  label,
  icon,
  iconOnly = false,
  error,
  hint,
  required,
  className,
  children,
}: FieldProps) {
  const id = useId();
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;
  const describedBy = [error ? errorId : null, hint ? hintId : null].filter(Boolean).join(' ') || undefined;

  return (
    <div className={cn('w-full', className)}>
      <label
        htmlFor={id}
        className="rsvp-label flex items-center gap-1.5"
        title={iconOnly ? label : undefined}
      >
        {icon && (
          <span aria-hidden="true" className={cn('shrink-0', iconOnly ? 'text-ink' : 'text-muted')}>
            {icon}
          </span>
        )}
        {iconOnly ? <span className="sr-only">{label}</span> : label}
        {required && (
          <span aria-hidden="true" className="text-danger">
            {' '}
            *
          </span>
        )}
        {required && <span className="sr-only"> (required)</span>}
      </label>

      {children({ id, 'aria-invalid': Boolean(error), 'aria-describedby': describedBy })}

      {/* Errors are announced politely and never signalled by colour alone. */}
      {error && (
        <p id={errorId} role="alert" className="mt-1 text-sm font-medium text-danger">
          {error}
        </p>
      )}
      {hint && (
        <p id={hintId} className="rsvp-hint mt-1">
          {hint}
        </p>
      )}
    </div>
  );
}

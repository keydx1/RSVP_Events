import type { ReactNode } from 'react';
import type { InvitationOrientation } from '@/types/models';

const OPTIONS: InvitationOrientation[] = ['portrait', 'landscape'];

/** Portrait/landscape choice shared by the gallery, the designer and New template. */
export function OrientationToggle({
  value,
  onChange,
  label = 'Orientation',
  icon,
  iconOnly = false,
  hint,
  className,
}: {
  value: InvitationOrientation;
  onChange: (value: InvitationOrientation) => void;
  label?: string;
  icon?: ReactNode;
  /** Show the icon alone; the label becomes a tooltip and screen-reader text. */
  iconOnly?: boolean;
  hint?: string;
  className?: string;
}) {
  return (
    <div className={className}>
      <p
        className="rsvp-label flex items-center gap-1.5"
        title={iconOnly ? label : undefined}
      >
        {icon && (
          <span
            aria-hidden="true"
            className={`shrink-0 ${iconOnly ? 'text-ink' : 'text-muted'}`}
          >
            {icon}
          </span>
        )}
        {iconOnly ? <span className="sr-only">{label}</span> : label}
      </p>
      <div
        role="group"
        aria-label={label}
        className="inline-flex w-full rounded-[var(--radius-sm)] border border-line p-1"
      >
        {OPTIONS.map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={value === option}
            onClick={() => onChange(option)}
            className={`flex-1 rounded-[calc(var(--radius-sm)-2px)] px-3 py-1.5 text-sm font-semibold capitalize transition ${
              value === option ? 'bg-primary-tint text-primary-strong' : 'text-muted hover:text-ink'
            }`}
          >
            {option}
          </button>
        ))}
      </div>
      {hint && <p className="rsvp-hint mt-1">{hint}</p>}
    </div>
  );
}

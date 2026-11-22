import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft } from 'lucide-react';
import { cn } from './cn';

/**
 * The one "back" affordance used across detail screens. The icon sits in its own
 * chip so the target reads as a control, not as body text, while the whole pill
 * stays a single tab stop.
 *
 * Pass `label` instead of children for an icon-only back control; the label is
 * then its accessible name.
 */
export function BackLink({
  to,
  children,
  className,
  label,
}: {
  to: string;
  children?: ReactNode;
  className?: string;
  label?: string;
}) {
  const accessibleName = typeof children === 'string' ? children : label;

  return (
    <Link
      to={to}
      aria-label={accessibleName}
      className={cn('rsvp-back-link', !children && 'rsvp-back-link--icon', className)}
    >
      <span className="rsvp-back-link__icon" aria-hidden="true">
        <ChevronLeft size={14} strokeWidth={2.5} />
      </span>
      {children ? <span>{children}</span> : null}
    </Link>
  );
}
//
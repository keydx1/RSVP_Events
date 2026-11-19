import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft } from 'lucide-react';
import { cn } from './cn';

/**
 * The one "back" affordance used across detail screens. The icon sits in its own
 * chip so the target reads as a control, not as body text, while the whole pill
 * stays a single tab stop.
 */
export function BackLink({
  to,
  children,
  className,
}: {
  to: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <Link to={to} className={cn('rsvp-back-link', className)}>
      <span className="rsvp-back-link__icon" aria-hidden="true">
        <ChevronLeft size={14} strokeWidth={2.5} />
      </span>
      <span>{children}</span>
    </Link>
  );
}

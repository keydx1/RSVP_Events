import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { cn } from './cn';

/**
 * The "All events" affordance for a card header.
 *
 * Every role that lists a slice of events uses this one control, so the link
 * reads as a pill you can click rather than underlined body text. The arrow
 * nudges toward its destination on hover; the whole pill stays one tab stop.
 */
export function CardLink({
  to,
  children,
  className,
}: {
  to: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <Link to={to} className={cn('rsvp-card-link', className)}>
      <span>{children}</span>
      <ArrowRight
        size={13}
        strokeWidth={2.5}
        aria-hidden="true"
        className="rsvp-card-link__icon"
      />
    </Link>
  );
}

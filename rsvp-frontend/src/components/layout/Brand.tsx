import { useId } from 'react';
import { Link } from 'react-router-dom';
import { cn } from '@/components/ui/cn';

type BrandTone = 'default' | 'inverse';

/**
 * The system mark — a green tile holding a calendar with a check badge, the
 * same artwork as the app icon. Drawn as SVG so it stays sharp at any size and
 * takes its colours from the brand tokens (§3.2: no hex in components).
 */
export function BrandMark({
  size = 36,
  className,
}: {
  size?: number;
  className?: string;
}) {
  // `useId` keeps the gradient unique when several marks share a page; the
  // colons React adds are not safe inside a `url(#…)` reference.
  const gradientId = `brand-mark-${useId().replace(/:/g, '')}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      aria-hidden="true"
      focusable="false"
      className={cn('shrink-0', className)}
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" style={{ stopColor: 'var(--brand-mark-1)' }} />
          <stop offset="1" style={{ stopColor: 'var(--brand-mark-2)' }} />
        </linearGradient>
      </defs>

      <rect width="40" height="40" rx="11" fill={`url(#${gradientId})`} />

      {/* Sparkles around the calendar. */}
      <path
        d="M7.4 8.6l.62 1.68 1.68.62-1.68.62-.62 1.68-.62-1.68-1.68-.62 1.68-.62z"
        fill="var(--brand-mark-paper)"
        opacity="0.9"
      />
      <path
        d="M32.9 7.1l.5 1.35 1.35.5-1.35.5-.5 1.35-.5-1.35-1.35-.5 1.35-.5z"
        fill="var(--brand-mark-paper)"
        opacity="0.75"
      />

      {/* Calendar page with its two binding rings. */}
      <rect
        x="13"
        y="10.8"
        width="2.1"
        height="4.4"
        rx="1.05"
        fill="var(--brand-mark-paper)"
      />
      <rect
        x="24.9"
        y="10.8"
        width="2.1"
        height="4.4"
        rx="1.05"
        fill="var(--brand-mark-paper)"
      />
      <rect
        x="8.6"
        y="12.9"
        width="22.8"
        height="16.8"
        rx="3.6"
        fill="var(--brand-mark-paper)"
      />
      <rect
        x="8.6"
        y="12.9"
        width="22.8"
        height="4.4"
        rx="2.2"
        fill="var(--brand-mark-dot)"
        opacity="0.45"
      />

      {/* Date grid. */}
      <g fill="var(--brand-mark-dot)">
        <circle cx="14" cy="21.6" r="1.3" opacity="0.85" />
        <circle cx="19.5" cy="21.6" r="1.3" opacity="0.5" />
        <circle cx="25" cy="21.6" r="1.3" opacity="0.85" />
        <circle cx="14" cy="26.1" r="1.3" opacity="0.5" />
        <circle cx="19.5" cy="26.1" r="1.3" opacity="0.85" />
      </g>

      {/* Check badge, ringed so it reads on any part of the gradient. */}
      <circle
        cx="29"
        cy="29.4"
        r="6.3"
        fill="var(--brand-mark-badge)"
        stroke="var(--brand-mark-paper)"
        strokeWidth="1.7"
      />
      <path
        d="M26.2 29.5l2 2 3.9-4"
        fill="none"
        stroke="var(--brand-mark-paper)"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * The wordmark: "RSVP" in the brand green, "Event" in the surface's ink —
 * the same split as the logo lockup in the design.
 */
export function BrandWordmark({
  className,
  tone = 'default',
}: {
  className?: string;
  tone?: BrandTone;
}) {
  return (
    <span
      className={cn(
        'font-display leading-none font-extrabold tracking-[-0.02em]',
        className,
      )}
    >
      <span
        className={
          tone === 'inverse' ? 'text-[color:var(--brand-mark-1)]' : 'text-primary-strong'
        }
      >
        RSVP
      </span>
      <span
        className={tone === 'inverse' ? 'text-[color:var(--auth-panel-ink)]' : 'text-ink'}
      >
        Event
      </span>
    </span>
  );
}

/**
 * Mark + wordmark (+ optional workspace label), linked to the signed-in role's
 * home. `inverse` is for the always-dark auth panel.
 */
export function Brand({
  to,
  subtitle,
  size = 'md',
  tone = 'default',
  className,
}: {
  to: string;
  subtitle?: string;
  size?: 'md' | 'lg';
  tone?: BrandTone;
  className?: string;
}) {
  const large = size === 'lg';

  return (
    <Link
      to={to}
      className={cn(
        'flex items-center gap-2.5 rounded-[var(--radius-sm)] px-1 py-1 transition',
        tone === 'inverse' ? 'hover:bg-white/5' : 'hover:bg-bg',
        className,
      )}
    >
      <BrandMark size={large ? 40 : 34} />
      <span className="min-w-0">
        <span className="block truncate">
          <BrandWordmark
            tone={tone}
            className={large ? 'text-[19px]' : 'text-base'}
          />
        </span>
        {subtitle && (
          <span
            className={cn(
              'block text-xs',
              tone === 'inverse' ? 'opacity-70' : 'text-muted',
            )}
          >
            {subtitle}
          </span>
        )}
      </span>
    </Link>
  );
}

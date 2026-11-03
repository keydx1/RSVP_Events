import type { ReactNode } from 'react';
import { AlertTriangle, Inbox, RefreshCw } from 'lucide-react';
import { cn } from './cn';
import { Button } from './Button';
import { toUserMessage } from '@/lib/errors';

/** Loading skeleton — every list view has one (§4.5). */
export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('animate-pulse rounded-[var(--radius-sm)] bg-line', className)} />;
}

export function TableSkeleton({ rows = 6, columns = 4 }: { rows?: number; columns?: number }) {
  return (
    <div className="space-y-2" aria-busy="true" aria-live="polite">
      <span className="sr-only">Loading data…</span>
      {Array.from({ length: rows }).map((_, rowIndex) => (
        <div key={rowIndex} className="flex gap-2">
          {Array.from({ length: columns }).map((__, colIndex) => (
            <Skeleton key={colIndex} className="h-9 flex-1" />
          ))}
        </div>
      ))}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
  icon,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center px-4 py-12 text-center">
      <div className="mb-3 grid h-12 w-12 place-items-center rounded-full bg-surface text-muted">
        {icon ?? <Inbox size={22} aria-hidden="true" />}
      </div>
      <h3 className="font-display text-base font-bold">{title}</h3>
      {description && <p className="rsvp-hint mt-1 max-w-sm">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorState({
  title = 'Something went wrong',
  message,
  onRetry,
}: {
  title?: string;
  message?: string;
  onRetry?: () => void;
}) {
  // Pages pass the caught error's raw message; sanitise it here so one helper
  // covers every screen instead of each page repeating the mapping.
  const text = message ? toUserMessage(message) : undefined;

  return (
    <div role="alert" className="flex flex-col items-center justify-center px-4 py-10 text-center">
      <div className="mb-3 grid h-12 w-12 place-items-center rounded-full bg-danger-bg text-danger">
        <AlertTriangle size={22} aria-hidden="true" />
      </div>
      <h3 className="font-display text-base font-bold">{title}</h3>
      {text && <p className="rsvp-hint mt-1 max-w-sm">{text}</p>}
      {onRetry && (
        <Button
          variant="secondary"
          className="mt-4"
          onClick={onRetry}
          icon={<RefreshCw size={15} aria-hidden="true" />}
        >
          Try again
        </Button>
      )}
    </div>
  );
}

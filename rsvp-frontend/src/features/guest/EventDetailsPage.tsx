import { CalendarPlus, Clock, MapPin, Users } from 'lucide-react';
import { Card, CardHeader } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { ExternalLinkButton } from '@/components/ui/Button';
import { ErrorState, Skeleton } from '@/components/ui/States';
import { useInvitation } from './useInvitation';
import { calendarUrl } from '@/api/invitations';
import { countdown, formatDateTime } from '@/lib/formatters';
import { useEventClock } from '@/hooks/useEventClock';
import { EVENT_STATUS_LABELS, EVENT_STATUS_TONE } from '@/types/enums';

export function EventDetailsPage() {
  const { token, data, isLoading, isError, error, refetch } = useInvitation();
  // Derived from the timestamps, so the countdown crosses zero on screen.
  const clock = useEventClock(data?.event);

  if (isLoading) {
    return (
      <div className="mx-auto max-w-[var(--content-narrow)]">
        <Skeleton className="h-72" />
      </div>
    );
  }

  if (isError || !data) {
    return <ErrorState message={(error as Error)?.message} onRetry={() => void refetch()} />;
  }

  const { event } = data;

  return (
    <div className="mx-auto max-w-[var(--content-narrow)] space-y-4">
      <Card>
        <CardHeader
          title={event.title}
          description={event.category?.name ? `Category: ${event.category.name}` : undefined}
          actions={
            <Badge tone={EVENT_STATUS_TONE[event.status]}>{EVENT_STATUS_LABELS[event.status]}</Badge>
          }
        />

        {event.starts_at && (
          <p className="mb-4 text-sm font-semibold text-primary-strong">
            {clock.isOver
              ? 'This event has finished'
              : clock.hasStarted
                ? 'Happening now'
                : `Starts ${countdown(event.starts_at)}`}
          </p>
        )}

        <dl className="space-y-3 text-sm">
          <div className="flex items-start gap-3">
            <Clock size={17} aria-hidden="true" className="mt-0.5 shrink-0 text-muted" />
            <div>
              <dt className="text-xs text-muted">Start</dt>
              <dd>{formatDateTime(event.starts_at)}</dd>
              {event.ends_at && (
                <>
                  <dt className="mt-1 text-xs text-muted">End</dt>
                  <dd>{formatDateTime(event.ends_at)}</dd>
                </>
              )}
            </div>
          </div>

          <div className="flex items-start gap-3">
            <MapPin size={17} aria-hidden="true" className="mt-0.5 shrink-0 text-muted" />
            <div>
              <dt className="text-xs text-muted">Venue</dt>
              <dd>{event.venue_name ?? 'To be announced'}</dd>
              {event.venue_address && <dd className="text-muted">{event.venue_address}</dd>}
            </div>
          </div>

          <div className="flex items-start gap-3">
            <Users size={17} aria-hidden="true" className="mt-0.5 shrink-0 text-muted" />
            <div>
              <dt className="text-xs text-muted">Capacity</dt>
              <dd>{event.capacity ? `${event.capacity} guests` : 'Unlimited'}</dd>
            </div>
          </div>
        </dl>

        {event.description && (
          <div className="mt-4 border-t border-line pt-4">
            <h3 className="font-display text-sm font-bold">About this event</h3>
            <p className="mt-1 text-sm whitespace-pre-line text-muted">{event.description}</p>
          </div>
        )}

        <div className="mt-5">
          <ExternalLinkButton
            href={calendarUrl(token)}
            icon={<CalendarPlus size={16} aria-hidden="true" />}
          >
            Add to calendar (.ics)
          </ExternalLinkButton>
        </div>
      </Card>
    </div>
  );
}

import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { CalendarDays, MapPin } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { LinkButton } from '@/components/ui/Button';
import { ErrorState, Skeleton } from '@/components/ui/States';
import { InvitationCanvas } from '@/features/invitation/InvitationCanvas';
import { EventBanner, bannerFromEvent } from '@/features/invitation/EventBanner';
import { ThemeRibbon } from '@/features/invitation/ThemeRibbon';
import { ThemeToggle } from '@/components/layout/ThemeToggle';
import { AttendanceConfirmation } from '@/features/invitation/AttendanceConfirmation';
import { getPublicEvent, submitPublicAttendance } from '@/api/invitations';
import { APP_NAME } from '@/lib/constants';
import { formatDateTime } from '@/lib/formatters';
import { useEventClock } from '@/hooks/useEventClock';

/**
 * Public event landing page (/guest/public/:slug).
 *
 * This is the destination of the organizer's "share link". It needs no session:
 * it shows the event details and the exact invitation design applied to the
 * event. RSVP itself still happens through a guest's personal token link.
 */
export function PublicEventPage() {
  const { slug = '' } = useParams<{ slug: string }>();

  const query = useQuery({
    queryKey: ['public-event', slug],
    queryFn: () => getPublicEvent(slug),
    enabled: Boolean(slug),
  });

  // A share link left open closes RSVP the moment the deadline passes.
  const clock = useEventClock(query.data?.event);

  if (query.isLoading) {
    return (
      <div className="mx-auto max-w-[560px] space-y-4 px-4 py-10">
        <Skeleton className="h-64" />
        <Skeleton className="h-32" />
      </div>
    );
  }

  if (query.isError || !query.data) {
    return (
      <div className="mx-auto max-w-[560px] px-4 py-16">
        <ErrorState
          title="Event not found"
          message="This share link may be outdated or the event was removed."
          onRetry={() => void query.refetch()}
        />
      </div>
    );
  }

  const { event, theme, template, rsvp_open } = query.data;
  const landscape = template?.design?.orientation === 'landscape';

  return (
    <div className="relative min-h-dvh bg-bg px-4 py-8 sm:py-12">
      {/* Top-right display switch, the same placement the account screens use. */}
      <div className="absolute top-[max(1rem,env(safe-area-inset-top))] right-[max(1rem,env(safe-area-inset-right))] z-10">
        <ThemeToggle />
      </div>

      <div className={`mx-auto space-y-4 ${landscape ? 'max-w-[880px]' : 'max-w-[560px]'}`}>
        <p className="text-center text-xs font-semibold tracking-[0.24em] text-muted uppercase">
          {APP_NAME}
        </p>

        <EventBanner banner={bannerFromEvent(event)} />

        {template?.design ? (
          <InvitationCanvas
            design={template.design}
            event={event}
            themeAccent={theme?.colors?.accent ?? null}
          />
        ) : (
          <section
            className="rounded-[var(--radius-lg)] border border-line p-6 text-center sm:p-8"
            style={{ background: theme?.colors?.bg ?? 'var(--bg-alt)' }}
          >
            <p className="text-xs tracking-[0.2em] text-muted uppercase">You are invited</p>
            <h1
              className="font-display mt-2 text-2xl font-bold sm:text-3xl"
              style={{ color: theme?.colors?.ink ?? 'var(--ink)' }}
            >
              {event.title}
            </h1>
            {event.description && <p className="mt-3 text-sm text-muted">{event.description}</p>}
          </section>
        )}

        {/* Theme colours sit below the template on every generated link. */}
        <ThemeRibbon theme={theme} />

        {/* The shared link collects attendance without requiring an account. */}
        <AttendanceConfirmation
          submit={(payload) => submitPublicAttendance(slug, payload)}
          eventTitle={event.title}
        />

        <Card>
          <dl className="space-y-3 text-sm">
            <div className="flex items-start gap-3">
              <CalendarDays size={17} aria-hidden="true" className="mt-0.5 shrink-0 text-muted" />
              <div>
                <dt className="text-xs text-muted">Starts</dt>
                <dd>{formatDateTime(event.starts_at)}</dd>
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
          </dl>
        </Card>

        <div className="flex flex-col items-center gap-2">
          {rsvp_open && !clock.rsvpClosed ? (
            <LinkButton to="/login">Sign in to RSVP</LinkButton>
          ) : (
            <Badge tone="neutral">RSVP closed</Badge>
          )}
          <p className="rsvp-hint text-center">
            Use the personal invitation link from your host to respond.{' '}
            <Link to="/login" className="rsvp-link">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}

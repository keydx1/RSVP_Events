import { Link } from 'react-router-dom';
import { CalendarDays, ClipboardPen, MapPin, Ticket as TicketIcon } from 'lucide-react';
import { Card, CardHeader } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { LinkButton } from '@/components/ui/Button';
import { ErrorState, Skeleton } from '@/components/ui/States';
import { useInvitation } from './useInvitation';
import { formatDateTime } from '@/lib/formatters';
import { RSVP_STATUS_LABELS, RSVP_STATUS_TONE } from '@/types/enums';

export function InvitationPage() {
  const { token, data, isLoading, isError, error, refetch } = useInvitation();

  if (isLoading) {
    return (
      <div className="mx-auto max-w-[var(--content-narrow)] space-y-4">
        <Skeleton className="h-40" />
        <Skeleton className="h-32" />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <ErrorState
        title="Invitation not found"
        message={(error as Error)?.message ?? 'This link may have expired.'}
        onRetry={() => void refetch()}
      />
    );
  }

  const { guest, event, theme, template, rsvp, permissions } = data;
  const primary = theme?.colors?.primary ?? 'var(--green-deep)';

  return (
    <div className="mx-auto max-w-[var(--content-narrow)] space-y-4">
      {/* Hero — themed by the organizer's chosen palette */}
      <section
        className="rounded-[var(--radius-lg)] border border-line p-6 text-center sm:p-8"
        style={{ background: theme?.colors?.bg ?? 'var(--bg-alt)' }}
      >
        <p className="text-xs tracking-[0.2em] text-muted uppercase">You are invited</p>
        <h2
          className="font-display mt-2 text-2xl font-bold sm:text-3xl"
          style={{ color: theme?.colors?.ink ?? 'var(--ink)' }}
        >
          {event.title}
        </h2>
        <p className="mt-2 text-sm text-muted">Dear {guest.name},</p>
        {event.description && <p className="mt-3 text-sm text-muted">{event.description}</p>}

        <div className="mt-4 flex flex-wrap justify-center gap-2">
          {rsvp ? (
            <Badge tone={RSVP_STATUS_TONE[rsvp.status]}>Your RSVP: {RSVP_STATUS_LABELS[rsvp.status]}</Badge>
          ) : (
            <Badge tone="mark">Awaiting your response</Badge>
          )}
          {!permissions.rsvp_open && <Badge tone="neutral">RSVP closed</Badge>}
        </div>

        <div className="mt-5 flex flex-wrap justify-center gap-2">
          {permissions.rsvp_form && (
            <LinkButton to={`/guest/${token}/rsvp`} icon={<ClipboardPen size={16} aria-hidden="true" />}>
              {rsvp ? 'Update my RSVP' : 'RSVP now'}
            </LinkButton>
          )}
          {permissions.ticket && (
            <LinkButton
              to={`/guest/${token}/ticket`}
              variant="secondary"
              icon={<TicketIcon size={16} aria-hidden="true" />}
            >
              View my e-ticket
            </LinkButton>
          )}
        </div>

        <span
          aria-hidden="true"
          className="mt-6 block h-1 w-24 rounded-full mx-auto"
          style={{ background: primary }}
        />
      </section>

      <Card>
        <CardHeader title="Where and when" />
        <dl className="space-y-3 text-sm">
          <div className="flex items-start gap-3">
            <CalendarDays size={17} aria-hidden="true" className="mt-0.5 shrink-0 text-muted" />
            <div>
              <dt className="text-xs text-muted">Starts</dt>
              <dd>{formatDateTime(event.starts_at)}</dd>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <CalendarDays size={17} aria-hidden="true" className="mt-0.5 shrink-0 text-muted" />
            <div>
              <dt className="text-xs text-muted">RSVP deadline</dt>
              <dd>{formatDateTime(event.rsvp_deadline)}</dd>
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

      {template && template.blocks.length > 0 && (
        <Card>
          <CardHeader title="From the organizer" />
          <ul className="space-y-3">
            {template.blocks.map((block, index) => (
              <li key={index} className="rounded-[var(--radius-sm)] bg-bg p-3">
                <p className="text-xs tracking-widest text-muted uppercase">{block.type}</p>
                {block.title && <p className="font-semibold">{block.title}</p>}
                {block.subtitle && <p className="text-sm text-muted">{block.subtitle}</p>}
                {block.body && <p className="mt-1 text-sm text-muted">{block.body}</p>}
              </li>
            ))}
          </ul>
        </Card>
      )}

      <p className="text-center text-xs text-muted">
        Need more? See the{' '}
        <Link to={`/guest/${token}/details`} className="rsvp-link">
          full event details
        </Link>{' '}
        or open your{' '}
        <Link to={`/guest/${token}/ticket`} className="rsvp-link">
          e-ticket
        </Link>
        .
      </p>
    </div>
  );
}

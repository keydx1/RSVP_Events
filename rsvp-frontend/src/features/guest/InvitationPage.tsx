import { useState } from 'react';
import { CalendarDays, ClipboardPen, MapPin, Ticket as TicketIcon } from 'lucide-react';
import { Card, CardHeader } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button, LinkButton } from '@/components/ui/Button';
import { ErrorState, Skeleton } from '@/components/ui/States';
import { InvitationCanvas } from '@/features/invitation/InvitationCanvas';
import { EventBanner, bannerFromEvent } from '@/features/invitation/EventBanner';
import { ThemeRibbon } from '@/features/invitation/ThemeRibbon';
import { AttendanceConfirmation } from '@/features/invitation/AttendanceConfirmation';
import { submitAttendance } from '@/api/invitations';
import { RsvpForm } from './RsvpForm';
import { useInvitation } from './useInvitation';
import { formatDateTime } from '@/lib/formatters';
import { RSVP_ATTENDANCE_LABELS, RSVP_STATUS_TONE } from '@/types/enums';

const BLOCK_TITLES: Record<string, string> = {
  hero: 'Welcome',
  details: 'Event details',
  rsvp: 'RSVP',
  footer: 'Closing note',
};

/**
 * Templates store `{{event.title}}`-style tokens (see TemplateSeeder).
 * Substituting them here keeps the organizer's wording while showing the real
 * event values instead of the raw braces.
 */
function fillTemplate(text: string | null | undefined, values: Record<string, string>): string {
  if (!text) return '';
  return text.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (_, key: string) => values[key] ?? '').trim();
}

export function InvitationPage() {
  const { token, data, isLoading, isError, error, refetch } = useInvitation();
  const [editingRsvp, setEditingRsvp] = useState(false);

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

  const { guest, event, theme, template, rsvp, permissions, seating } = data;
  const primary = theme?.colors?.primary ?? 'var(--green-deep)';

  const placeholders: Record<string, string> = {
    'event.title': event.title,
    'event.description': event.description ?? '',
    'event.venue_name': event.venue_name ?? 'To be announced',
    'event.venue_address': event.venue_address ?? '',
    'event.starts_at': formatDateTime(event.starts_at),
    'guest.name': guest.name,
  };

  // The hero block repeats the hero section rendered above it.
  const extraBlocks = (template?.blocks ?? []).filter((block) => block.type !== 'hero');
  const landscape = template?.design?.orientation === 'landscape';

  return (
    <div
      className={`mx-auto space-y-4 ${landscape ? 'max-w-[880px]' : 'max-w-[var(--content-narrow)]'}`}
    >
      {/* The organizer's custom banner heads the invitation on every link. */}
      <EventBanner banner={bannerFromEvent(event)} />

      {template?.design ? (
        <div className="space-y-3">
          {/* The organizer's designed invitation — same component as the designer preview. */}
          <div className={`mx-auto w-full ${landscape ? 'max-w-[800px]' : 'max-w-[520px]'}`}>
            <InvitationCanvas
              design={template.design}
              event={event}
              guest={guest}
              themeAccent={theme?.colors?.accent ?? null}
            />
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2">
            {rsvp ? (
              <Badge tone={RSVP_STATUS_TONE[rsvp.status]}>
                Your RSVP: {RSVP_ATTENDANCE_LABELS[rsvp.status]}
              </Badge>
            ) : (
              <Badge tone="mark">Awaiting your response</Badge>
            )}
          </div>

          <div className="flex flex-wrap justify-center gap-2">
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
        </div>
      ) : (
        /* Hero — themed by the organizer's chosen palette */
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
              <Badge tone={RSVP_STATUS_TONE[rsvp.status]}>
                Your RSVP: {RSVP_ATTENDANCE_LABELS[rsvp.status]}
              </Badge>
            ) : (
              <Badge tone="mark">Awaiting your response</Badge>
            )}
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
      )}

      {/* Theme colours sit below the template on every generated link. */}
      <ThemeRibbon theme={theme} />

      {/* Attendance confirmation sits directly below the displayed template. */}
      <AttendanceConfirmation
        submit={(payload) => submitAttendance(token, payload)}
        defaultName={guest.name}
        eventTitle={event.title}
      />

      {/* Guests answer (and see their confirmation) inside the link itself. */}
      {!rsvp || editingRsvp ? (
        <RsvpForm
          onSaved={editingRsvp ? () => setEditingRsvp(false) : undefined}
          onCancel={editingRsvp ? () => setEditingRsvp(false) : undefined}
        />
      ) : (
        <Card>
        <CardHeader
          title="Your response"
          description={
            rsvp
              ? `Recorded ${formatDateTime(rsvp.responded_at)} for ${guest.name}.`
              : `We have not heard from ${guest.name} yet.`
          }
          actions={
            rsvp ? (
              <Badge tone={RSVP_STATUS_TONE[rsvp.status]}>
                {RSVP_ATTENDANCE_LABELS[rsvp.status]}
              </Badge>
            ) : (
              <Badge tone="mark">No response</Badge>
            )
          }
        />

        <dl className="grid gap-3 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs text-muted">Guest</dt>
              <dd className="font-semibold">{guest.name}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted">Status</dt>
              <dd className="font-semibold">{RSVP_ATTENDANCE_LABELS[rsvp.status]}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted">Responded on</dt>
              <dd className="font-semibold">{formatDateTime(rsvp.responded_at)}</dd>
            </div>
            {rsvp.status === 'confirmed' && (
              <div>
                <dt className="text-xs text-muted">Seats reserved</dt>
                <dd className="font-semibold">{rsvp.guest_count}</dd>
              </div>
            )}
            {rsvp.status === 'declined' && (
              <div className="rounded-[var(--radius-sm)] bg-danger-bg p-3 sm:col-span-2">
                <dt className="text-xs text-muted">Reason for not attending</dt>
                <dd className="font-semibold">
                  {rsvp.decline_reason ?? rsvp.message ?? 'No reason provided.'}
                </dd>
              </div>
            )}
            {rsvp.message && rsvp.status !== 'declined' && (
              <div className="sm:col-span-2">
                <dt className="text-xs text-muted">Your note to the organizer</dt>
                <dd className="font-semibold">{rsvp.message}</dd>
              </div>
            )}
            {rsvp.dietary_restrictions && (
              <div className="sm:col-span-2">
                <dt className="text-xs text-muted">Dietary restrictions</dt>
                <dd className="font-semibold">{rsvp.dietary_restrictions}</dd>
              </div>
            )}
        </dl>

        {permissions.manage_rsvp && (
          <div className="mt-4">
            <Button variant="secondary" onClick={() => setEditingRsvp(true)}>
              Change my response
            </Button>
          </div>
        )}
        </Card>
      )}

      {/* An attending guest gets their e-ticket inside the invitation itself;
          every line below mirrors what they submitted on the RSVP form. */}
      {rsvp?.status === 'confirmed' && rsvp.ticket && (
        <Card>
          <CardHeader
            title="Your e-ticket"
            description="Present this at the entrance — the details match your RSVP."
            actions={
              rsvp.ticket.is_checked_in ? (
                <Badge tone="success">Checked in</Badge>
              ) : (
                <Badge tone="mark">Not scanned yet</Badge>
              )
            }
          />

          <div className="rounded-[var(--radius-lg)] border border-line p-5 text-center">
            <p className="text-xs tracking-[0.2em] text-muted uppercase">E-ticket</p>
            <h3 className="font-display mt-1 text-xl font-bold">{event.title}</h3>
            <p className="rsvp-hint">
              {formatDateTime(event.starts_at)}
              {event.venue_name ? ` · ${event.venue_name}` : ''}
            </p>

            <p className="font-display mt-4 text-2xl font-bold tracking-[0.15em] text-primary-strong">
              {rsvp.ticket.ticket_code}
            </p>
            <p className="rsvp-hint mt-1">
              {guest.name} · {rsvp.guest_count} {rsvp.guest_count === 1 ? 'seat' : 'seats'}
            </p>
          </div>

          <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs text-muted">Attendee name</dt>
              <dd className="font-semibold">{guest.name}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted">Seats reserved</dt>
              <dd className="font-semibold">{rsvp.guest_count}</dd>
            </div>
            {rsvp.companions && rsvp.companions.length > 0 && (
              <div className="sm:col-span-2">
                <dt className="text-xs text-muted">Companions</dt>
                <dd className="space-y-1">
                  {rsvp.companions.map((companion) => (
                    <span key={companion.id} className="flex flex-wrap justify-between gap-2">
                      <span className="font-semibold">{companion.name}</span>
                      {companion.dietary_restrictions && (
                        <span className="text-muted">{companion.dietary_restrictions}</span>
                      )}
                    </span>
                  ))}
                </dd>
              </div>
            )}
            {rsvp.dietary_restrictions && (
              <div className="sm:col-span-2">
                <dt className="text-xs text-muted">Dietary restrictions</dt>
                <dd className="font-semibold">{rsvp.dietary_restrictions}</dd>
              </div>
            )}
            {rsvp.message && (
              <div className="sm:col-span-2">
                <dt className="text-xs text-muted">Your note to the organizer</dt>
                <dd className="font-semibold">{rsvp.message}</dd>
              </div>
            )}
            {seating && (
              <div className="sm:col-span-2">
                <dt className="text-xs text-muted">Table and seat</dt>
                <dd className="font-semibold">
                  {seating.table_name ?? 'Table'} · Seat {seating.seat_number}
                </dd>
              </div>
            )}
          </dl>

          <div className="mt-5">
            <LinkButton
              to={`/guest/${token}/ticket`}
              variant="secondary"
              icon={<TicketIcon size={16} aria-hidden="true" />}
            >
              Open full e-ticket
            </LinkButton>
          </div>
        </Card>
      )}

      {seating && (
        <Card>
          <CardHeader
            title="Your seat"
            description={`${seating.table_name ?? 'Table'} · Seat ${seating.seat_number}`}
            actions={<Badge tone="success">Assigned</Badge>}
          />
          <dl className="grid gap-3 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs text-muted">Table</dt>
              <dd className="font-semibold">{seating.table_name ?? '—'}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted">Your seat</dt>
              <dd className="font-semibold">Seat {seating.seat_number}</dd>
            </div>
            {seating.seats.length > 0 && (
              <div className="sm:col-span-2">
                <dt className="text-xs text-muted">Companion seats</dt>
                <dd className="space-y-1">
                  {seating.seats.map((seat) => (
                    <span key={`${seat.name}-${seat.seat_number}`} className="flex justify-between gap-2">
                      <span>{seat.name}</span>
                      <span className="text-muted">Seat {seat.seat_number}</span>
                    </span>
                  ))}
                </dd>
              </div>
            )}
          </dl>
          <p className="rsvp-hint mt-3">
            Your host may still update the seating plan before the event. Check back here for the
            latest seat.
          </p>
        </Card>
      )}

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

      {!template?.design && extraBlocks.length > 0 && (
        <Card>
          <CardHeader title="From the organizer" />
          <ul className="space-y-3">
            {extraBlocks.map((block, index) => {
              const title = fillTemplate(block.title, placeholders);
              const subtitle = fillTemplate(block.subtitle, placeholders);
              const body = fillTemplate(block.body, placeholders);

              return (
                <li key={index} className="rounded-[var(--radius-sm)] bg-bg p-3">
                  <p className="text-xs tracking-widest text-muted uppercase">
                    {BLOCK_TITLES[block.type] ?? block.type}
                  </p>
                  {title && <p className="font-semibold">{title}</p>}
                  {subtitle && <p className="text-sm text-muted">{subtitle}</p>}
                  {body && <p className="mt-1 text-sm text-muted">{body}</p>}
                </li>
              );
            })}
          </ul>
        </Card>
      )}
    </div>
  );
}

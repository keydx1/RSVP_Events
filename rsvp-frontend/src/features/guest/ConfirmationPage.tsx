import { useQuery } from '@tanstack/react-query';
import { CheckCircle2, RefreshCcw, Ticket as TicketIcon, XCircle } from 'lucide-react';
import { Card, CardHeader } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { LinkButton } from '@/components/ui/Button';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/States';
import { useInvitation } from './useInvitation';
import { getInvitationRsvp } from '@/api/invitations';
import { QUERY_KEYS } from '@/lib/constants';
import { formatDateTime } from '@/lib/formatters';
import { RSVP_ATTENDANCE_LABELS, RSVP_STATUS_TONE } from '@/types/enums';

export function ConfirmationPage() {
  const { token, data: invitation } = useInvitation();
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: QUERY_KEYS.invitationRsvp(token),
    queryFn: () => getInvitationRsvp(token),
    enabled: Boolean(token),
  });

  if (isLoading) {
    return (
      <div className="mx-auto max-w-[var(--content-narrow)]">
        <Skeleton className="h-72" />
      </div>
    );
  }

  if (isError) {
    return <ErrorState message={(error as Error)?.message} onRetry={() => void refetch()} />;
  }

  if (!data) {
    return (
      <div className="mx-auto max-w-[var(--content-narrow)]">
        <Card>
          <EmptyState
            title="No RSVP yet"
            description="Submit the RSVP form and your confirmation will appear here."
            action={<LinkButton to={`/guest/${token}/rsvp`}>Go to the RSVP form</LinkButton>}
          />
        </Card>
      </div>
    );
  }

  const { rsvp, event } = data;
  const confirmed = rsvp.status === 'confirmed';
  const declined = rsvp.status === 'declined';

  return (
    <div className="mx-auto max-w-[var(--content-narrow)] space-y-4">
      <Card>
        <div className="flex flex-col items-center py-4 text-center">
          <div
            className={`mb-3 grid h-14 w-14 place-items-center rounded-full ${
              confirmed ? 'bg-primary-tint text-primary-strong' : declined ? 'bg-danger-bg text-danger' : 'bg-info-bg text-info'
            }`}
          >
            {confirmed ? (
              <CheckCircle2 size={28} aria-hidden="true" />
            ) : declined ? (
              <XCircle size={28} aria-hidden="true" />
            ) : (
              <RefreshCcw size={26} aria-hidden="true" />
            )}
          </div>
          <h2 className="font-display text-xl font-bold">
            {confirmed ? 'You are confirmed' : declined ? 'You declined' : 'Marked as maybe'}
          </h2>
          <p className="rsvp-hint mt-1">{event.title}</p>
          <div className="mt-3">
            <Badge tone={RSVP_STATUS_TONE[rsvp.status]}>{RSVP_ATTENDANCE_LABELS[rsvp.status]}</Badge>
          </div>
        </div>

        <dl className="mt-4 grid gap-3 border-t border-line pt-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-xs text-muted">Guest</dt>
            <dd className="font-semibold">{invitation?.guest.name ?? 'You'}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted">Response recorded</dt>
            <dd className="font-semibold">{formatDateTime(rsvp.responded_at)}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted">Seats reserved</dt>
            <dd className="font-semibold">{confirmed ? rsvp.guest_count : 0}</dd>
          </div>
          {rsvp.dietary_restrictions && (
            <div className="sm:col-span-2">
              <dt className="text-xs text-muted">Dietary restrictions</dt>
              <dd className="font-semibold">{rsvp.dietary_restrictions}</dd>
            </div>
          )}
          {declined && rsvp.decline_reason && (
            <div className="sm:col-span-2">
              <dt className="text-xs text-muted">Reason for not attending</dt>
              <dd className="font-semibold">{rsvp.decline_reason}</dd>
            </div>
          )}
          {rsvp.message && (
            <div className="sm:col-span-2">
              <dt className="text-xs text-muted">Your message</dt>
              <dd className="font-semibold">{rsvp.message}</dd>
            </div>
          )}
        </dl>

        <div className="mt-5 flex flex-wrap gap-2">
          {confirmed && (
            <LinkButton to={`/guest/${token}/ticket`} icon={<TicketIcon size={16} aria-hidden="true" />}>
              View my e-ticket
            </LinkButton>
          )}
          {invitation?.permissions.manage_rsvp && (
            <LinkButton to={`/guest/${token}/manage`} variant="secondary">
              Change my response
            </LinkButton>
          )}
        </div>
      </Card>

      {rsvp.ticket && (
        <Card>
          <CardHeader title="Ticket" description="Present this code at the entrance." />
          <p className="font-display text-2xl font-bold tracking-widest text-primary-strong">
            {rsvp.ticket.ticket_code}
          </p>
        </Card>
      )}
    </div>
  );
}

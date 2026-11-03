import { useQuery } from '@tanstack/react-query';
import { CalendarDays, Mail, MapPin } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { LinkButton } from '@/components/ui/Button';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/States';
import { listMyInvitations } from '@/api/invitations';
import { QUERY_KEYS } from '@/lib/constants';
import { formatDate } from '@/lib/formatters';
import { RSVP_STATUS_LABELS, RSVP_STATUS_TONE } from '@/types/enums';
import { useAuth } from '@/hooks/useAuth';

export function MyInvitationsPage() {
  const { isAuthenticated } = useAuth();

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: QUERY_KEYS.guestInvitations,
    queryFn: listMyInvitations,
    enabled: isAuthenticated,
    retry: false,
  });

  return (
    <div className="mx-auto max-w-[var(--content-narrow)] space-y-4">
      <div>
        <h2 className="font-display text-xl font-bold">Your invitations</h2>
        <p className="rsvp-hint mt-1">
          {isAuthenticated
            ? 'Every event you have been invited to. Open one to RSVP, view your e-ticket or check the details.'
            : 'Open the invitation link from your email to see the event and RSVP.'}
        </p>
      </div>

      {!isAuthenticated ? (
        <Card>
          <EmptyState
            icon={<Mail size={22} aria-hidden="true" />}
            title="Invitation link needed"
            description="Guests do not need an account. Open the personal link the organizer sent you, or sign in to have your invitations listed here."
            action={<LinkButton to="/login">Sign in</LinkButton>}
          />
        </Card>
      ) : isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
        </div>
      ) : isError ? (
        <ErrorState message={(error as Error)?.message} onRetry={() => void refetch()} />
      ) : !data?.length ? (
        <Card>
          <EmptyState
            icon={<Mail size={22} aria-hidden="true" />}
            title="No invitations yet"
            description="When an organizer invites this Gmail address, the event shows up here."
          />
        </Card>
      ) : (
        <ul className="space-y-3">
          {data.map((guest) => (
            <li key={guest.id}>
              <Card>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="font-display font-bold">
                      {guest.event?.title ?? `Event #${guest.event_id}`}
                    </h3>
                    <p className="mt-1 flex items-center gap-2 text-sm text-muted">
                      <CalendarDays size={14} aria-hidden="true" />
                      {formatDate(guest.event?.starts_at)}
                      {guest.event?.venue_name && (
                        <>
                          <MapPin size={14} aria-hidden="true" className="ml-1" />
                          {guest.event.venue_name}
                        </>
                      )}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    {guest.rsvp ? (
                      <Badge tone={RSVP_STATUS_TONE[guest.rsvp.status]}>
                        {RSVP_STATUS_LABELS[guest.rsvp.status]}
                      </Badge>
                    ) : (
                      <Badge tone="mark">Awaiting your RSVP</Badge>
                    )}
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap gap-2">
                  <LinkButton to={`/guest/${guest.invitation_token}/invitation`} size="sm">
                    Open invitation
                  </LinkButton>
                  <LinkButton
                    to={`/guest/${guest.invitation_token}/ticket`}
                    size="sm"
                    variant="secondary"
                  >
                    E-ticket
                  </LinkButton>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

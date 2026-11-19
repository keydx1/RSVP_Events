import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { RefreshCcw, Trash2 } from 'lucide-react';
import { Card, CardHeader } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button, LinkButton } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/States';
import { useInvitation } from './useInvitation';
import { cancelRsvp } from '@/api/invitations';
import { toApiError } from '@/api/client';
import { QUERY_KEYS } from '@/lib/constants';
import { formatDateTime } from '@/lib/formatters';
import { toast } from '@/stores/toastStore';
import { RSVP_STATUS_LABELS, RSVP_STATUS_TONE } from '@/types/enums';

export function ManageRsvpPage() {
  const { token, data, isLoading, isError, error, refetch } = useInvitation();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [confirming, setConfirming] = useState(false);

  const cancelMutation = useMutation({
    mutationFn: () => cancelRsvp(token),
    onSuccess: () => {
      toast.success('Your RSVP was cancelled.');
      setConfirming(false);
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.invitation(token) });
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.invitationRsvp(token) });
      navigate(`/guest/${token}/rsvp`);
    },
    onError: (caught) => toast.error(toApiError(caught).message),
  });

  if (isLoading) {
    return (
      <div className="mx-auto max-w-[var(--content-narrow)]">
        <Skeleton className="h-64" />
      </div>
    );
  }

  if (isError || !data) {
    return <ErrorState message={(error as Error)?.message} onRetry={() => void refetch()} />;
  }

  const { rsvp, permissions, event } = data;

  if (!rsvp) {
    return (
      <div className="mx-auto max-w-[var(--content-narrow)]">
        <Card>
          <EmptyState
            title="There is no RSVP to manage"
            description="Send your response first and you will be able to change or cancel it here."
            action={<LinkButton to={`/guest/${token}/rsvp`}>Go to the RSVP form</LinkButton>}
          />
        </Card>
      </div>
    );
  }

  if (!permissions.manage_rsvp) {
    return (
      <div className="mx-auto max-w-[var(--content-narrow)]">
        <Card>
          <CardHeader
            title="Changes are closed"
            description="The RSVP deadline has passed, so this response can no longer be changed."
          />
          <p className="text-sm text-muted">
            Deadline: {formatDateTime(event.rsvp_deadline)}. Please contact the organizer if something changed.
          </p>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[var(--content-narrow)] space-y-4">
      <Card>
        <CardHeader
          title="Update or cancel"
          description="Your current response is shown below."
          actions={<Badge tone={RSVP_STATUS_TONE[rsvp.status]}>{RSVP_STATUS_LABELS[rsvp.status]}</Badge>}
        />

        <dl className="grid gap-3 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-xs text-muted">Seats</dt>
            <dd className="font-semibold">{rsvp.guest_count}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted">Responded</dt>
            <dd className="font-semibold">{formatDateTime(rsvp.responded_at)}</dd>
          </div>
          {rsvp.dietary_restrictions && (
            <div className="sm:col-span-2">
              <dt className="text-xs text-muted">Dietary restrictions</dt>
              <dd className="font-semibold">{rsvp.dietary_restrictions}</dd>
            </div>
          )}
          {rsvp.decline_reason && (
            <div className="sm:col-span-2">
              <dt className="text-xs text-muted">Reason for not attending</dt>
              <dd className="font-semibold">{rsvp.decline_reason}</dd>
            </div>
          )}
        </dl>

        <div className="mt-5 flex flex-wrap gap-2">
          <LinkButton to={`/guest/${token}/rsvp`} icon={<RefreshCcw size={16} aria-hidden="true" />}>
            Change my response
          </LinkButton>
          <Button
            variant="danger"
            onClick={() => setConfirming(true)}
            icon={<Trash2 size={16} aria-hidden="true" />}
          >
            Cancel my RSVP
          </Button>
        </div>
      </Card>

      <ConfirmDialog
        open={confirming}
        title="Cancel your RSVP?"
        message="Your seat and e-ticket will be released. You can respond again while RSVPs are open."
        confirmLabel="Cancel RSVP"
        loading={cancelMutation.isPending}
        onCancel={() => setConfirming(false)}
        onConfirm={() => cancelMutation.mutate()}
      />
    </div>
  );
}

import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import { CalendarPlus, RefreshCw } from 'lucide-react';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button, LinkButton } from '@/components/ui/Button';
import { ErrorState, Skeleton } from '@/components/ui/States';
import { PaymentStep } from './PaymentStep';
import { fetchOrganizerSubscription, startOrganizerRenewal } from '@/api/organizerRegistration';
import { toApiError } from '@/api/client';
import { useAuth } from '@/hooks/useAuth';
import { QUERY_KEYS } from '@/lib/constants';
import { formatDateTime } from '@/lib/formatters';
import { toast } from '@/stores/toastStore';
import type { OrganizerApplicationPayload } from '@/types/organizer';

export function OrganizerRenewPage() {
  const navigate = useNavigate();
  const { role } = useAuth();
  const [application, setApplication] = useState<OrganizerApplicationPayload | null>(null);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: QUERY_KEYS.organizerSubscription,
    queryFn: fetchOrganizerSubscription,
  });

  const renewMutation = useMutation({
    mutationFn: startOrganizerRenewal,
    onSuccess: (created) => {
      sessionStorage.setItem('organizer_application_token', created.application_token);
      setApplication(created);
      toast.success('Renewal started. Complete the GCash payment.');
    },
    onError: (mutationError) => toast.error(toApiError(mutationError).message),
  });

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-48" />
      </div>
    );
  }

  if (isError || !data) {
    return <ErrorState message={(error as Error)?.message} onRetry={() => void refetch()} />;
  }

  const openToken = application?.application_token ?? data.open_application?.application_token ?? null;
  const openStatus = application?.status ?? data.open_application?.status ?? null;
  const payment = application?.payment ?? data.payment;
  const eligible = data.organizer.status !== 'none' || role === 'organizer';

  function submitted() {
    if (!openToken) return;
    navigate(`/organizer/pending?token=${openToken}`, { replace: true });
  }

  return (
    <div className="mx-auto w-full max-w-3xl p-4 sm:p-6 lg:p-8">
      <PageHeader
        title="Renew organizer access"
        description="One GCash payment extends your organizer workspace by 30 days."
        actions={
          <Button
            variant="secondary"
            onClick={() => void refetch()}
            icon={<RefreshCw size={15} aria-hidden="true" />}
          >
            Refresh
          </Button>
        }
      />

      <Card className="mb-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold tracking-wide text-muted uppercase">
              Current subscription
            </p>
            <p className="mt-1 font-display text-lg font-bold">
              {formatDateTime(data.organizer.until)}
            </p>
            <p className="rsvp-hint mt-1">
              A new payment extends from the later of today or the current end date — no unused days
              are lost.
            </p>
          </div>
          <Badge tone={data.organizer.status === 'active' ? 'success' : 'danger'}>
            {data.organizer.status === 'active' ? 'Active' : 'Expired'}
          </Badge>
        </div>
      </Card>

      {openToken && openStatus === 'pending_review' ? (
        <Card>
          <h2 className="font-display text-lg font-bold">Renewal payment received</h2>
          <p className="rsvp-hint mt-1">
            Your renewal receipt was received. Your 30-day extension activates automatically.
          </p>
          <LinkButton to={`/organizer/pending?token=${openToken}`} className="mt-4">
            View renewal status
          </LinkButton>
        </Card>
      ) : openToken ? (
        <PaymentStep
          token={openToken}
          payment={payment}
          onSubmitted={submitted}
          submitLabel="Submit renewal receipt"
        />
      ) : eligible ? (
        <Card>
          <h2 className="font-display text-lg font-bold">
            Pay ₱{(payment.amount / 100).toFixed(2)} for 30 more days
          </h2>
          <p className="rsvp-hint mt-1">
            GCash only. Access extends as soon as you submit your renewal receipt.
          </p>
          <Button
            className="mt-4"
            loading={renewMutation.isPending}
            onClick={() => renewMutation.mutate()}
            icon={<CalendarPlus size={16} aria-hidden="true" />}
          >
            Start renewal
          </Button>
        </Card>
      ) : (
        <Card>
          <h2 className="font-display text-lg font-bold">No organizer account found</h2>
          <p className="rsvp-hint mt-1">
            Register as an organizer first, then you can renew from this page.
          </p>
          <LinkButton to="/sign-up/organizer" className="mt-4">
            Register as organizer
          </LinkButton>
          <Link to="/guest/invitations" className="rsvp-link mt-3 block text-sm font-semibold">
            Back to my invitations
          </Link>
        </Card>
      )}
    </div>
  );
}

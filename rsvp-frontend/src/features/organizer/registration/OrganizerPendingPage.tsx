import { useEffect, useMemo, useRef } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { CheckCircle2, Clock, RefreshCw, XCircle } from 'lucide-react';
import { Badge, type BadgeTone } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { LoadingScreen } from '@/components/ui/LoadingScreen';
import { ErrorState, Skeleton } from '@/components/ui/States';
import { PaymentStep } from './PaymentStep';
import {
  fetchMyOrganizerApplication,
  fetchOrganizerApplication,
} from '@/api/organizerRegistration';
import { useAuth } from '@/hooks/useAuth';
import { useAuthStore } from '@/stores/authStore';
import { QUERY_KEYS } from '@/lib/constants';
import { formatDateTime } from '@/lib/formatters';
import type { OrganizerApplicationStatus } from '@/types/organizer';

const TONES: Record<string, BadgeTone> = {
  payment_pending: 'neutral',
  paid: 'success',
  rejected: 'danger',
  expired: 'neutral',
  none: 'neutral',
};

const MESSAGES: Record<string, string> = {
  payment_pending: 'Waiting for your GCash payment. Pay exactly ₱200.00, then upload the receipt below.',
  paid: 'Payment received. Your organizer access is active — opening your workspace…',
  rejected: 'This application was rejected. Check the reason below.',
  expired: 'This application has expired.',
  none: 'No organizer application is linked to this account yet.',
};

export function OrganizerPendingPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const bootstrap = useAuthStore((state) => state.bootstrap);
  const { status: authStatus } = useAuth();

  // The application token is the credential here, so an applicant who has not
  // paid yet reaches this page without any session at all.
  const authenticated = authStatus === 'authenticated';

  const token = useMemo(() => {
    return params.get('token') ?? sessionStorage.getItem('organizer_application_token');
  }, [params]);

  const startedAt = useRef(Date.now());
  const handledPaid = useRef(false);

  const { data, isLoading, isError, error, refetch, isFetching } = useQuery({
    queryKey: QUERY_KEYS.organizerApplication(token),
    queryFn: () =>
      token ? fetchOrganizerApplication(token) : fetchMyOrganizerApplication(),
    enabled: Boolean(token) || authenticated,
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      const open = status === 'payment_pending';
      const withinWindow = Date.now() - startedAt.current < 10 * 60 * 1000;
      return open && withinWindow ? 5000 : false;
    },
  });

  // Keep the token around for refreshes and for the payment retry form.
  useEffect(() => {
    if (!token && data?.application_token) {
      sessionStorage.setItem('organizer_application_token', data.application_token);
    }
  }, [token, data?.application_token]);

  useEffect(() => {
    if (data?.status !== 'paid' || handledPaid.current) return;

    handledPaid.current = true;
    sessionStorage.removeItem('organizer_application_token');
    void (async () => {
      await bootstrap();
      // A verified receipt signs the applicant in; a gateway payment settled in
      // another tab does not, so those applicants sign in with their password.
      navigate(
        useAuthStore.getState().status === 'authenticated'
          ? '/organizer/welcome'
          : '/login',
        { replace: true },
      );
    })();
  }, [data?.status, bootstrap, navigate]);

  // No token to resume and nobody signed in yet: wait for the session check
  // before bouncing, otherwise a refresh sends a signed-in applicant back to
  // the form to upload their valid ID a second time.
  if (!token && !authenticated) {
    if (authStatus === 'idle' || authStatus === 'loading') {
      return <LoadingScreen label="Checking your application…" />;
    }

    return <Navigate to="/sign-up/organizer" replace />;
  }

  if (isLoading) {
    return (
      <div className="mx-auto w-full max-w-2xl space-y-4 px-4 py-10">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-48" />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="mx-auto w-full max-w-2xl px-4 py-10">
        <ErrorState message={(error as Error)?.message} onRetry={() => void refetch()} />
      </div>
    );
  }

  const status = data.status as OrganizerApplicationStatus | 'none';
  const referenceToken = token ?? data.application_token;
  const showPaymentForm = status === 'payment_pending' && Boolean(referenceToken);

  const stages = [
    { label: 'Guest account created', done: status !== 'none' },
    {
      label: 'GCash proof submitted',
      done: ['paid', 'rejected'].includes(status),
    },
    { label: 'Organizer access active', done: status === 'paid' },
  ];

  return (
    <div className="mx-auto w-full max-w-2xl space-y-4 px-4 py-10">
      <Card>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h1 className="font-display text-xl font-bold">Organizer application</h1>
            <p className="rsvp-hint mt-1">{MESSAGES[status]}</p>
          </div>
          <Badge tone={TONES[status] ?? 'neutral'} icon={status === 'paid' ? <CheckCircle2 size={12} aria-hidden="true" /> : undefined}>
            {data.status_label ?? (status === 'none' ? 'No application' : status)}
          </Badge>
        </div>

        <ol className="mt-5 space-y-2">
          {stages.map((stage) => (
            <li key={stage.label} className="flex items-center gap-2 text-sm">
              {stage.done ? (
                <CheckCircle2 size={16} aria-hidden="true" className="text-primary-strong" />
              ) : (
                <Clock size={16} aria-hidden="true" className="text-muted" />
              )}
              <span className={stage.done ? 'font-medium' : 'text-muted'}>{stage.label}</span>
            </li>
          ))}
        </ol>

        <dl className="mt-5 grid gap-2 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-xs font-semibold tracking-wide text-muted uppercase">Submitted</dt>
            <dd className="mt-0.5">{formatDateTime(data.created_at)}</dd>
          </div>
          <div>
            <dt className="text-xs font-semibold tracking-wide text-muted uppercase">
              Organizer access until
            </dt>
            <dd className="mt-0.5">{formatDateTime(data.organizer_until)}</dd>
          </div>
        </dl>

        {status === 'rejected' && data.rejection_reason && (
          <div className="mt-4 flex items-start gap-2 rounded-[var(--radius-sm)] bg-danger-bg p-3 text-sm text-danger">
            <XCircle size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
            <span>
              <strong>Rejected:</strong> {data.rejection_reason}
            </span>
          </div>
        )}

        {status === 'none' && (
          <div className="mt-4 flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => navigate('/sign-up/organizer')}>
              Register as organizer
            </Button>
            <Link to="/guest/invitations" className="rsvp-link self-center text-sm font-semibold">
              Go to my invitations
            </Link>
          </div>
        )}

        {status !== 'paid' && status !== 'none' && (
          <div className="mt-5 flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              loading={isFetching}
              onClick={() => void refetch()}
              icon={<RefreshCw size={15} aria-hidden="true" />}
            >
              Refresh status
            </Button>

            {status === 'expired' && (
              <Link to="/organizer/renew" className="rsvp-link text-sm font-semibold">
                Renew organizer access
              </Link>
            )}
          </div>
        )}
      </Card>

      {showPaymentForm && referenceToken && (
        <PaymentStep
          token={referenceToken}
          payment={data.payment}
          onSubmitted={(state) => {
            if (state.status !== 'paid') {
              void refetch();
              return;
            }

            handledPaid.current = true;
            sessionStorage.removeItem('organizer_application_token');
            void (async () => {
              await bootstrap();
              navigate(
                useAuthStore.getState().status === 'authenticated'
                  ? '/organizer/welcome'
                  : '/login',
                { replace: true },
              );
            })();
          }}
          submitLabel="Submit GCash receipt"
        />
      )}
    </div>
  );
}

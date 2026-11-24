import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FileImage, IdCard, RefreshCw, ShieldAlert, Trash2 } from 'lucide-react';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button, ExternalLinkButton } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { SearchInput } from '@/components/ui/SearchInput';
import { EmptyState, ErrorState, TableSkeleton } from '@/components/ui/States';
import { Pagination } from '@/components/ui/Pagination';
import { Table, TBody, TD, TH, THead, TR } from '@/components/ui/Table';
import { deleteOrganizerApplication, listOrganizerApplications } from '@/api/organizerRegistration';
import { toApiError } from '@/api/client';
import { useDebounce } from '@/hooks/useDebounce';
import { useNow } from '@/hooks/useNow';
import { DEFAULT_PAGE_SIZE, QUERY_KEYS } from '@/lib/constants';
import { formatDateTime } from '@/lib/formatters';
import { toast } from '@/stores/toastStore';
import type { AdminOrganizerApplication } from '@/types/organizer';

function money(cents: number | null): string {
  return cents === null ? '—' : `₱${(cents / 100).toFixed(2)}`;
}

/** Live remaining time on the 30-day organizer window. */
function SubscriptionTimer({ until, now }: { until: string | null; now: number }) {
  if (!until) {
    return <span className="block text-xs text-muted">—</span>;
  }

  const remainingMs = new Date(until).getTime() - now;
  if (Number.isNaN(remainingMs)) {
    return <span className="block text-xs text-muted">—</span>;
  }

  const ended = remainingMs <= 0;
  const totalSeconds = Math.max(0, Math.floor(remainingMs / 1000));
  const days = Math.floor(totalSeconds / 86_400);
  const hours = Math.floor((totalSeconds % 86_400) / 3_600);
  const minutes = Math.floor((totalSeconds % 3_600) / 60);
  const seconds = totalSeconds % 60;
  const pad = (value: number) => String(value).padStart(2, '0');

  return (
    <span className="block">
      <span
        className={[
          'block font-mono text-xs font-semibold tabular-nums',
          ended ? 'text-danger' : days < 3 ? 'text-primary-strong' : 'text-ink',
        ].join(' ')}
      >
        {ended
          ? 'Expired'
          : `${days}d ${pad(hours)}h ${pad(minutes)}m ${pad(seconds)}s`}
      </span>
      <span className="block text-xs text-muted">Until {formatDateTime(until)}</span>
    </span>
  );
}

/**
 * Phones get one stacked card per application: seven table columns never fit a
 * narrow screen without sideways scrolling.
 */
function ApplicationCard({
  application,
  now,
  onProof,
  onId,
  onDelete,
}: {
  application: AdminOrganizerApplication;
  now: number;
  onProof: (application: AdminOrganizerApplication) => void;
  onId: (application: AdminOrganizerApplication) => void;
  onDelete: (application: AdminOrganizerApplication) => void;
}) {
  return (
    <article className="rounded-[var(--radius-md)] border border-line bg-surface p-3.5">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="font-display text-base font-bold break-words">
            {application.full_name}
          </h3>
          <p className="text-xs text-muted break-words">{application.email}</p>
          <p className="text-xs text-muted break-words">{application.phone}</p>
          {application.valid_id_name && (
            <p className="text-xs text-muted break-words">ID: {application.valid_id_name}</p>
          )}
        </div>
        <Badge tone={application.status === 'paid' ? 'success' : 'neutral'}>
          {application.status_label ?? application.status}
        </Badge>
      </div>

      <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-3 border-t border-line pt-3 text-xs">
        <div className="min-w-0">
          <dt className="text-[11px] font-semibold tracking-wide text-muted uppercase">
            Organization
          </dt>
          <dd className="mt-0.5 break-words">{application.organization_name ?? '—'}</dd>
          <dd className="text-muted break-words">
            {application.event_types.length ? application.event_types.join(', ') : '—'}
          </dd>
          {application.is_renewal && (
            <Badge tone="mark" className="mt-1">
              Renewal
            </Badge>
          )}
        </div>

        <div className="min-w-0">
          <dt className="text-[11px] font-semibold tracking-wide text-muted uppercase">
            GCash payment
          </dt>
          <dd className="mt-0.5 font-mono break-all">
            {application.gcash_reference ?? 'No reference yet'}
          </dd>
          <dd className="text-muted break-words">
            {money(application.declared_amount ?? application.amount)}
            {application.gcash_sender_number ? ` · ${application.gcash_sender_number}` : ''}
          </dd>
          {application.reference_claimed_elsewhere && (
            <Badge
              tone="danger"
              className="mt-1"
              icon={<ShieldAlert size={11} aria-hidden="true" />}
            >
              Duplicate warning
            </Badge>
          )}
        </div>

        <div className="min-w-0">
          <dt className="text-[11px] font-semibold tracking-wide text-muted uppercase">
            30-day access
          </dt>
          <dd className="mt-0.5">
            <SubscriptionTimer until={application.organizer_until} now={now} />
          </dd>
        </div>

        <div className="min-w-0">
          <dt className="text-[11px] font-semibold tracking-wide text-muted uppercase">
            Submitted
          </dt>
          <dd className="mt-0.5 text-muted">{formatDateTime(application.created_at)}</dd>
        </div>
      </dl>

      <div className="mt-3 flex flex-wrap gap-1.5 border-t border-line pt-3">
        {application.proof_url && (
          <Button
            size="sm"
            variant="secondary"
            onClick={() => onProof(application)}
            icon={<FileImage size={15} aria-hidden="true" />}
          >
            Receipt
          </Button>
        )}

        {application.valid_id_url && (
          <Button
            size="sm"
            variant="secondary"
            onClick={() => onId(application)}
            icon={<IdCard size={15} aria-hidden="true" />}
          >
            Valid ID
          </Button>
        )}

        <Button
          size="sm"
          variant="secondary"
          className="text-danger"
          onClick={() => onDelete(application)}
          icon={<Trash2 size={15} aria-hidden="true" />}
        >
          Delete
        </Button>
      </div>
    </article>
  );
}

function ApplicationTable({
  items,
  now,
  onProof,
  onId,
  onDelete,
}: {
  items: AdminOrganizerApplication[];
  now: number;
  onProof: (application: AdminOrganizerApplication) => void;
  onId: (application: AdminOrganizerApplication) => void;
  onDelete: (application: AdminOrganizerApplication) => void;
}) {
  return (
    <Table>
      <THead>
        <TH>Applicant</TH>
        <TH>Organization</TH>
        <TH>GCash payment</TH>
        <TH>Status</TH>
        <TH>30-day access</TH>
        <TH>Submitted</TH>
        <TH className="text-right">Actions</TH>
      </THead>
      <TBody>
        {items.map((application) => (
          <TR key={application.id}>
            <TD>
              <span className="block font-medium">{application.full_name}</span>
              {application.valid_id_name && (
                <span className="block text-xs text-muted">ID: {application.valid_id_name}</span>
              )}
              <span className="block text-xs text-muted">{application.email}</span>
              <span className="block text-xs text-muted">{application.phone}</span>
            </TD>
            <TD>
              <span className="block text-sm">{application.organization_name ?? '—'}</span>
              <span className="block text-xs text-muted">
                {application.event_types.length ? application.event_types.join(', ') : '—'}
              </span>
              {application.is_renewal && (
                <Badge tone="mark" className="mt-1">
                  Renewal
                </Badge>
              )}
            </TD>
            <TD>
              <span className="block font-mono text-xs">
                {application.gcash_reference ?? 'No reference yet'}
              </span>
              <span className="block text-xs text-muted">
                {money(application.declared_amount ?? application.amount)}
                {application.gcash_sender_number ? ` · ${application.gcash_sender_number}` : ''}
              </span>
              {application.reference_claimed_elsewhere && (
                <Badge
                  tone="danger"
                  className="mt-1"
                  icon={<ShieldAlert size={11} aria-hidden="true" />}
                >
                  Duplicate warning
                </Badge>
              )}
            </TD>
            <TD>
              <Badge tone={application.status === 'paid' ? 'success' : 'neutral'}>
                {application.status_label ?? application.status}
              </Badge>
            </TD>
            <TD>
              <SubscriptionTimer until={application.organizer_until} now={now} />
            </TD>
            <TD className="text-xs text-muted">{formatDateTime(application.created_at)}</TD>
            <TD>
              <div className="flex flex-wrap justify-end gap-1">
                {application.proof_url && (
                  <button
                    type="button"
                    onClick={() => onProof(application)}
                    className="rounded-[var(--radius-sm)] p-1.5 text-muted hover:bg-surface hover:text-ink"
                    aria-label={`View GCash receipt for ${application.full_name}`}
                  >
                    <FileImage size={15} aria-hidden="true" />
                  </button>
                )}

                {application.valid_id_url && (
                  <button
                    type="button"
                    onClick={() => onId(application)}
                    className="rounded-[var(--radius-sm)] p-1.5 text-muted hover:bg-surface hover:text-ink"
                    aria-label={`View valid ID for ${application.full_name}`}
                  >
                    <IdCard size={15} aria-hidden="true" />
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => onDelete(application)}
                  className="rounded-[var(--radius-sm)] p-1.5 text-muted hover:bg-danger-bg hover:text-danger"
                  aria-label={`Delete application for ${application.full_name}`}
                >
                  <Trash2 size={15} aria-hidden="true" />
                </button>
              </div>
            </TD>
          </TR>
        ))}
      </TBody>
    </Table>
  );
}

/** Both tables share the same cards on phones and rows on desktop. */
function ApplicationList({
  items,
  now,
  onProof,
  onId,
  onDelete,
  emptyTitle,
  emptyDescription,
}: {
  items: AdminOrganizerApplication[];
  now: number;
  onProof: (application: AdminOrganizerApplication) => void;
  onId: (application: AdminOrganizerApplication) => void;
  onDelete: (application: AdminOrganizerApplication) => void;
  emptyTitle: string;
  emptyDescription: string;
}) {
  if (!items.length) {
    return <EmptyState title={emptyTitle} description={emptyDescription} />;
  }

  return (
    <>
      <div className="space-y-3 md:hidden">
        {items.map((application) => (
          <ApplicationCard
            key={application.id}
            application={application}
            now={now}
            onProof={onProof}
            onId={onId}
            onDelete={onDelete}
          />
        ))}
      </div>

      <div className="hidden md:block">
        <ApplicationTable
          items={items}
          now={now}
          onProof={onProof}
          onId={onId}
          onDelete={onDelete}
        />
      </div>
    </>
  );
}

export function AdminOrganizerApplicationsPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const debounced = useDebounce(search);
  const [page, setPage] = useState(1);
  const [expiredPage, setExpiredPage] = useState(1);

  const [proofApp, setProofApp] = useState<AdminOrganizerApplication | null>(null);
  const [idApp, setIdApp] = useState<AdminOrganizerApplication | null>(null);
  const [deleteApp, setDeleteApp] = useState<AdminOrganizerApplication | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  // One ticking clock for every row keeps the countdowns in sync.
  const now = useNow();

  // A new search starts both tables at their first page.
  useEffect(() => {
    setPage(1);
    setExpiredPage(1);
  }, [debounced]);

  const paidParams = {
    page,
    per_page: DEFAULT_PAGE_SIZE,
    status: 'paid' as const,
    search: debounced || undefined,
  };

  const expiredParams = {
    page: expiredPage,
    per_page: DEFAULT_PAGE_SIZE,
    status: 'expired' as const,
    search: debounced || undefined,
  };

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: QUERY_KEYS.adminOrganizerApplications(paidParams),
    queryFn: () => listOrganizerApplications(paidParams),
    // A receipt is uploaded from the applicant's own session, so the table
    // re-reads the server: a newly paid application appears without an admin
    // pressing Refresh.
    refetchInterval: 10_000,
  });

  // Finished 30-day windows are kept aside here; their receipt and reference
  // stay claimed, so the same GCash payment can never unlock a second month.
  const {
    data: expiredData,
    isLoading: expiredLoading,
    isError: expiredIsError,
    error: expiredError,
    refetch: refetchExpired,
  } = useQuery({
    queryKey: QUERY_KEYS.adminOrganizerApplications(expiredParams),
    queryFn: () => listOrganizerApplications(expiredParams),
    refetchInterval: 10_000,
  });

  // Deleting the last row of a later page must not leave an empty table behind.
  useEffect(() => {
    if (data && data.items.length === 0 && page > 1) setPage(page - 1);
  }, [data, page]);

  useEffect(() => {
    if (expiredData && expiredData.items.length === 0 && expiredPage > 1) {
      setExpiredPage(expiredPage - 1);
    }
  }, [expiredData, expiredPage]);

  const invalidate = () =>
    void queryClient.invalidateQueries({ queryKey: ['admin', 'organizer-applications'] });

  // The button waits for the request, so it never flickers with the poll.
  async function refreshAll() {
    setRefreshing(true);
    try {
      await queryClient.invalidateQueries({ queryKey: ['admin', 'organizer-applications'] });
    } finally {
      setRefreshing(false);
    }
  }

  const deleteMutation = useMutation({
    mutationFn: (id: number) => deleteOrganizerApplication(id),
    onSuccess: () => {
      toast.success('Application and account deleted.');
      setDeleteApp(null);
      invalidate();
    },
    onError: (mutationError) => toast.error(toApiError(mutationError).message),
  });

  const total = data?.meta.total ?? 0;
  const expiredTotal = expiredData?.meta.total ?? 0;

  return (
    <>
      <PageHeader
        title="Organizer applications"
        description="Paid organizer applications with their GCash receipt and 30-day access — expired months are kept aside."
        actions={
          <Button
            variant="secondary"
            onClick={() => void refreshAll()}
            loading={refreshing}
            icon={<RefreshCw size={15} aria-hidden="true" />}
          >
            Refresh
          </Button>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Search name, email or GCash reference…"
        />
      </div>

      <Card className="p-4">
        <div className="mb-3 min-w-0">
          <h3 className="flex items-center gap-2 font-display text-base font-bold break-words">
            Paid
            <Badge tone="success">{total}</Badge>
          </h3>
          <p className="rsvp-hint mt-0.5">
            Activated organizers and their 30-day access window.
          </p>
        </div>

        {isLoading ? (
          <TableSkeleton columns={7} />
        ) : isError ? (
          <ErrorState message={(error as Error)?.message} onRetry={() => void refetch()} />
        ) : (
          <>
            <ApplicationList
              items={data?.items ?? []}
              now={now}
              onProof={setProofApp}
              onId={setIdApp}
              onDelete={setDeleteApp}
              emptyTitle="No paid applications found"
              emptyDescription="An application appears here as soon as its GCash receipt is verified."
            />

            {data && data.items.length > 0 && (
              <div className="mt-4">
                <Pagination meta={data.meta} onPageChange={setPage} />
              </div>
            )}
          </>
        )}
      </Card>

      <Card className="mt-4 p-4">
        <div className="mb-3 min-w-0">
          <h3 className="flex items-center gap-2 font-display text-base font-bold break-words">
            Expired
            <Badge tone="neutral">{expiredTotal}</Badge>
          </h3>
          <p className="rsvp-hint mt-0.5">
            Finished 30-day windows, set aside with their GCash receipt and reference still
            claimed so the same payment can never be reused.
          </p>
        </div>

        {expiredLoading ? (
          <TableSkeleton columns={7} />
        ) : expiredIsError ? (
          <ErrorState
            message={(expiredError as Error)?.message}
            onRetry={() => void refetchExpired()}
          />
        ) : (
          <>
            <ApplicationList
              items={expiredData?.items ?? []}
              now={now}
              onProof={setProofApp}
              onId={setIdApp}
              onDelete={setDeleteApp}
              emptyTitle="No expired applications"
              emptyDescription="A paid application moves here once its 30-day window ends."
            />

            {expiredData && expiredData.items.length > 0 && (
              <div className="mt-4">
                <Pagination meta={expiredData.meta} onPageChange={setExpiredPage} />
              </div>
            )}
          </>
        )}
      </Card>

      {/* Receipt review */}
      <Modal
        open={Boolean(proofApp)}
        onClose={() => setProofApp(null)}
        title="GCash receipt"
        description={proofApp ? `${proofApp.full_name} · ${proofApp.email}` : undefined}
        size="xl"
      >
        {proofApp && (
          <div className="grid gap-4 md:grid-cols-[1.2fr_1fr]">
            <div>
              {proofApp.proof_url ? (
                <img
                  src={proofApp.proof_url}
                  alt={`GCash receipt for ${proofApp.full_name}`}
                  className="max-h-[45dvh] w-full rounded-[var(--radius-sm)] border border-line object-contain sm:max-h-[60vh]"
                />
              ) : (
                <p className="rsvp-hint">No receipt uploaded.</p>
              )}
            </div>

            <div className="space-y-3 text-sm">
              <dl className="grid gap-2 sm:grid-cols-2">
                <div>
                  <dt className="text-xs text-muted uppercase">Reference</dt>
                  <dd className="font-mono text-xs break-all">{proofApp.gcash_reference ?? '—'}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted uppercase">Declared amount</dt>
                  <dd>{money(proofApp.declared_amount)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted uppercase">Name on ID</dt>
                  <dd className="break-words">{proofApp.valid_id_name ?? '—'}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted uppercase">Receiver number</dt>
                  <dd>{proofApp.gcash_sender_number ?? '—'}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted uppercase">Uploaded</dt>
                  <dd>{formatDateTime(proofApp.proof_uploaded_at)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted uppercase">Organization</dt>
                  <dd className="break-words">{proofApp.organization_name ?? '—'}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted uppercase">Applicant phone</dt>
                  <dd>{proofApp.phone}</dd>
                </div>
              </dl>

              {proofApp.reference_claimed_elsewhere && (
                <p className="rounded-[var(--radius-sm)] bg-danger-bg p-2.5 text-xs text-danger">
                  This reference or screenshot is also used by another application.
                </p>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Valid ID review */}
      <Modal
        open={Boolean(idApp)}
        onClose={() => setIdApp(null)}
        title="Valid ID"
        description={
          idApp ? `${idApp.valid_id_name ?? idApp.full_name} · ${idApp.email}` : undefined
        }
        size="xl"
      >
        {idApp && (
          <div className="grid gap-4 md:grid-cols-[1.2fr_1fr]">
            <div>
              {idApp.valid_id_url ? (
                <img
                  src={idApp.valid_id_url}
                  alt={`Valid ID of ${idApp.full_name}`}
                  className="max-h-[45dvh] w-full rounded-[var(--radius-sm)] border border-line bg-surface object-contain sm:max-h-[60vh]"
                />
              ) : (
                <p className="rsvp-hint">No valid ID uploaded.</p>
              )}
            </div>

            <div className="space-y-3 text-sm">
              <dl className="grid gap-2 sm:grid-cols-2">
                <div>
                  <dt className="text-xs text-muted uppercase">Name on ID</dt>
                  <dd className="break-words">{idApp.valid_id_name ?? '—'}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted uppercase">Applicant</dt>
                  <dd className="break-words">{idApp.full_name}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted uppercase">Email</dt>
                  <dd className="break-all">{idApp.email}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted uppercase">Phone</dt>
                  <dd>{idApp.phone}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted uppercase">Organization</dt>
                  <dd className="break-words">{idApp.organization_name ?? '—'}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted uppercase">Submitted</dt>
                  <dd>{formatDateTime(idApp.created_at)}</dd>
                </div>
              </dl>

              {idApp.valid_id_url && (
                <ExternalLinkButton
                  href={idApp.valid_id_url}
                  newTab
                  size="sm"
                  variant="secondary"
                >
                  Open full size
                </ExternalLinkButton>
              )}
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteApp)}
        title="Delete this application?"
        message={`This permanently deletes ${deleteApp?.full_name ?? 'this applicant'}'s application, its GCash reference, the uploaded ID/receipt files and their account. They disappear from Users too. This cannot be undone.`}
        confirmLabel="Delete application"
        typedConfirmation={deleteApp?.status === 'paid' ? 'DELETE' : undefined}
        loading={deleteMutation.isPending}
        onCancel={() => setDeleteApp(null)}
        onConfirm={() => deleteApp && deleteMutation.mutate(deleteApp.id)}
      />
    </>
  );
}

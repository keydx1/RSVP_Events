import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckCircle2,
  FileImage,
  RefreshCw,
  ShieldAlert,
  Trash2,
  Undo2,
  XCircle,
} from 'lucide-react';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { Badge, type BadgeTone } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Field } from '@/components/ui/Field';
import { Textarea } from '@/components/ui/Textarea';
import { SearchInput } from '@/components/ui/SearchInput';
import { Tabs } from '@/components/ui/Tabs';
import { EmptyState, ErrorState, TableSkeleton } from '@/components/ui/States';
import { Pagination } from '@/components/ui/Pagination';
import { Table, TBody, TD, TH, THead, TR } from '@/components/ui/Table';
import {
  approveOrganizerApplication,
  deleteOrganizerApplication,
  listOrganizerApplications,
  rejectOrganizerApplication,
  releaseOrganizerReference,
} from '@/api/organizerRegistration';
import { toApiError } from '@/api/client';
import { useDebounce } from '@/hooks/useDebounce';
import { useNow } from '@/hooks/useNow';
import { usePagination } from '@/hooks/usePagination';
import { QUERY_KEYS } from '@/lib/constants';
import { formatDateTime } from '@/lib/formatters';
import { toast } from '@/stores/toastStore';
import type {
  AdminOrganizerApplication,
  OrganizerApplicationStatus,
} from '@/types/organizer';

type StatusFilter = '' | OrganizerApplicationStatus;

const TONES: Record<OrganizerApplicationStatus, BadgeTone> = {
  payment_pending: 'neutral',
  pending_review: 'info',
  paid: 'success',
  rejected: 'danger',
  expired: 'neutral',
};

const CHECKLIST = [
  'It is a genuine GCash receipt',
  'Amount is exactly ₱1.00',
  'Recipient is 09270377666 with the expected account name',
  'The 13–20-digit reference matches the form',
  'Status is Completed / Successful, not Pending',
  'The date and time are recent and match the submission',
  'No duplicate reference or screenshot warning',
  'The full name matches the name printed on the valid ID',
  'The sender name matches the applicant (or is explained)',
];

function money(cents: number | null): string {
  return cents === null ? '—' : `₱${(cents / 100).toFixed(2)}`;
}

/** Live remaining time on the 30-day organizer window. */
function SubscriptionTimer({
  until,
  status,
  now,
}: {
  until: string | null;
  status: OrganizerApplicationStatus;
  now: number;
}) {
  if (!until) {
    const waiting = status === 'payment_pending' || status === 'pending_review';
    return (
      <span className="block text-xs text-muted">
        {waiting ? 'Starts after activation' : '—'}
      </span>
    );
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

export function AdminOrganizerApplicationsPage() {
  const queryClient = useQueryClient();
  const { page, setPage, perPage } = usePagination();
  const [status, setStatus] = useState<StatusFilter>('');
  const [search, setSearch] = useState('');
  const debounced = useDebounce(search);

  const [proofApp, setProofApp] = useState<AdminOrganizerApplication | null>(null);
  const [approveApp, setApproveApp] = useState<AdminOrganizerApplication | null>(null);
  const [releaseApp, setReleaseApp] = useState<AdminOrganizerApplication | null>(null);
  const [rejectApp, setRejectApp] = useState<AdminOrganizerApplication | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [deleteApp, setDeleteApp] = useState<AdminOrganizerApplication | null>(null);

  const params = {
    page,
    per_page: perPage,
    status: status || undefined,
    search: debounced || undefined,
  };

  const { data, isLoading, isError, error, refetch, isFetching } = useQuery({
    queryKey: QUERY_KEYS.adminOrganizerApplications(params),
    queryFn: () => listOrganizerApplications(params),
  });

  // One ticking clock for every row keeps the countdowns in sync.
  const now = useNow();

  const invalidate = () =>
    void queryClient.invalidateQueries({ queryKey: ['admin', 'organizer-applications'] });

  const approveMutation = useMutation({
    mutationFn: (id: number) => approveOrganizerApplication(id),
    onSuccess: (application) => {
      toast.success(`${application.full_name} is now an organizer for 30 days.`);
      setApproveApp(null);
      invalidate();
    },
    onError: (mutationError) => toast.error(toApiError(mutationError).message),
  });

  const rejectMutation = useMutation({
    mutationFn: ({ id, reason }: { id: number; reason: string }) =>
      rejectOrganizerApplication(id, reason),
    onSuccess: () => {
      toast.success('Application rejected. The GCash reference stays claimed.');
      setRejectApp(null);
      setRejectReason('');
      invalidate();
    },
    onError: (mutationError) => toast.error(toApiError(mutationError).message),
  });

  const releaseMutation = useMutation({
    mutationFn: (id: number) => releaseOrganizerReference(id),
    onSuccess: () => {
      toast.success('GCash reference released.');
      setReleaseApp(null);
      invalidate();
    },
    onError: (mutationError) => toast.error(toApiError(mutationError).message),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => deleteOrganizerApplication(id),
    onSuccess: () => {
      toast.success('Application deleted.');
      setDeleteApp(null);
      // The last row on a later page would leave an empty table behind.
      if (data?.items.length === 1 && page > 1) setPage(page - 1);
      invalidate();
    },
    onError: (mutationError) => toast.error(toApiError(mutationError).message),
  });

  const counts = data?.meta.status_counts ?? {};
  const tabs: Array<{ id: StatusFilter; label: string; count?: number }> = [
    { id: '', label: 'All' },
    { id: 'pending_review', label: 'Pending review', count: counts.pending_review },
    { id: 'payment_pending', label: 'Awaiting payment', count: counts.payment_pending },
    { id: 'paid', label: 'Paid', count: counts.paid },
    { id: 'rejected', label: 'Rejected', count: counts.rejected },
  ];

  return (
    <>
      <PageHeader
        title="Organizer applications"
        description="Review GCash receipts, reject duplicates and activate organizer access."
        actions={
          <Button
            variant="secondary"
            onClick={() => void refetch()}
            loading={isFetching}
            icon={<RefreshCw size={15} aria-hidden="true" />}
          >
            Refresh
          </Button>
        }
      />

      <Card className="p-4">
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <SearchInput
            value={search}
            onChange={(value) => {
              setSearch(value);
              setPage(1);
            }}
            placeholder="Search name, email or GCash reference…"
          />
        </div>

        <Tabs
          items={tabs}
          value={status}
          onChange={(value) => {
            setStatus(value);
            setPage(1);
          }}
          className="mb-4"
        />

        {isLoading ? (
          <TableSkeleton columns={7} />
        ) : isError ? (
          <ErrorState message={(error as Error)?.message} onRetry={() => void refetch()} />
        ) : !data?.items.length ? (
          <EmptyState
            title="No applications found"
            description="New organizer registrations appear here after the applicant submits a GCash receipt."
          />
        ) : (
          <>
            <Table>
              <THead>
                <TH>Applicant</TH>
                <TH>Organization</TH>
                <TH>GCash payment</TH>
                <TH>Status</TH>
                <TH>30-day access</TH>
                <TH>Submitted</TH>
                <TH className="text-right">Review</TH>
              </THead>
              <TBody>
                {data.items.map((application) => (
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
                      <span className="block font-mono text-xs">{application.gcash_reference ?? 'No reference yet'}</span>
                      <span className="block text-xs text-muted">
                        {money(application.declared_amount ?? application.amount)}
                        {application.gcash_sender_number ? ` · ${application.gcash_sender_number}` : ''}
                      </span>
                      {application.reference_claimed_elsewhere && (
                        <Badge tone="danger" className="mt-1" icon={<ShieldAlert size={11} aria-hidden="true" />}>
                          Duplicate warning
                        </Badge>
                      )}
                    </TD>
                    <TD>
                      <Badge tone={TONES[application.status]}>
                        {application.status_label ?? application.status}
                      </Badge>
                      {application.rejection_reason && (
                        <span className="mt-1 block max-w-[16rem] text-xs text-danger">
                          {application.rejection_reason}
                        </span>
                      )}
                    </TD>
                    <TD>
                      <SubscriptionTimer
                        until={application.organizer_until}
                        status={application.status}
                        now={now}
                      />
                    </TD>
                    <TD className="text-xs text-muted">{formatDateTime(application.created_at)}</TD>
                    <TD>
                      <div className="flex flex-wrap justify-end gap-1">
                        {application.proof_url && (
                          <button
                            type="button"
                            onClick={() => setProofApp(application)}
                            className="rounded-[var(--radius-sm)] p-1.5 text-muted hover:bg-surface hover:text-ink"
                            aria-label={`View GCash receipt for ${application.full_name}`}
                          >
                            <FileImage size={15} aria-hidden="true" />
                          </button>
                        )}

                        {application.valid_id_url && (
                          <a
                            href={application.valid_id_url}
                            target="_blank"
                            rel="noreferrer"
                            className="rounded-[var(--radius-sm)] px-1.5 py-1 text-xs font-semibold text-muted hover:bg-surface hover:text-ink"
                          >
                            ID
                          </a>
                        )}

                        {(application.status === 'pending_review' ||
                          (application.status === 'payment_pending' && application.has_proof)) && (
                          <button
                            type="button"
                            onClick={() => setApproveApp(application)}
                            className="rounded-[var(--radius-sm)] p-1.5 text-primary-strong hover:bg-surface"
                            aria-label={`Approve ${application.full_name}`}
                          >
                            <CheckCircle2 size={15} aria-hidden="true" />
                          </button>
                        )}

                        {(application.status === 'pending_review' ||
                          application.status === 'payment_pending') && (
                          <button
                            type="button"
                            onClick={() => {
                              setRejectApp(application);
                              setRejectReason('');
                            }}
                            className="rounded-[var(--radius-sm)] p-1.5 text-muted hover:bg-danger-bg hover:text-danger"
                            aria-label={`Reject ${application.full_name}`}
                          >
                            <XCircle size={15} aria-hidden="true" />
                          </button>
                        )}

                        {application.status === 'rejected' && application.gcash_reference && (
                          <button
                            type="button"
                            onClick={() => setReleaseApp(application)}
                            className="rounded-[var(--radius-sm)] p-1.5 text-muted hover:bg-surface hover:text-ink"
                            aria-label={`Release reference for ${application.full_name}`}
                          >
                            <Undo2 size={15} aria-hidden="true" />
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => setDeleteApp(application)}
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

            <div className="mt-4">
              <Pagination meta={data.meta} onPageChange={setPage} />
            </div>
          </>
        )}
      </Card>

      {/* Receipt + checklist review */}
      <Modal
        open={Boolean(proofApp)}
        onClose={() => setProofApp(null)}
        title="Review organizer application"
        description={proofApp ? `${proofApp.full_name} · ${proofApp.email}` : undefined}
        size="xl"
        footer={
          proofApp && (
            <>
              <Button variant="secondary" onClick={() => setProofApp(null)}>
                Close
              </Button>
              <Button
                variant="danger"
                onClick={() => {
                  setRejectApp(proofApp);
                  setRejectReason('');
                  setProofApp(null);
                }}
                icon={<XCircle size={16} aria-hidden="true" />}
              >
                Reject
              </Button>
              <Button
                onClick={() => {
                  setApproveApp(proofApp);
                  setProofApp(null);
                }}
                icon={<CheckCircle2 size={16} aria-hidden="true" />}
              >
                Approve
              </Button>
            </>
          )
        }
      >
        {proofApp && (
          <div className="grid gap-4 md:grid-cols-[1.2fr_1fr]">
            <div>
              {proofApp.proof_url ? (
                <img
                  src={proofApp.proof_url}
                  alt={`GCash receipt for ${proofApp.full_name}`}
                  className="max-h-[60vh] w-full rounded-[var(--radius-sm)] border border-line object-contain"
                />
              ) : (
                <p className="rsvp-hint">No receipt uploaded.</p>
              )}
            </div>

            <div className="space-y-3 text-sm">
              <dl className="grid grid-cols-2 gap-2">
                <div>
                  <dt className="text-xs text-muted uppercase">Reference</dt>
                  <dd className="font-mono text-xs">{proofApp.gcash_reference ?? '—'}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted uppercase">Declared amount</dt>
                  <dd>{money(proofApp.declared_amount)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted uppercase">Name on ID</dt>
                  <dd>{proofApp.valid_id_name ?? '—'}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted uppercase">Sender number</dt>
                  <dd>{proofApp.gcash_sender_number ?? '—'}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted uppercase">Uploaded</dt>
                  <dd>{formatDateTime(proofApp.proof_uploaded_at)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted uppercase">Organization</dt>
                  <dd>{proofApp.organization_name ?? '—'}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted uppercase">Applicant phone</dt>
                  <dd>{proofApp.phone}</dd>
                </div>
              </dl>

              {proofApp.reference_claimed_elsewhere && (
                <p className="rounded-[var(--radius-sm)] bg-danger-bg p-2.5 text-xs text-danger">
                  This reference or screenshot is already claimed by another application. Do not
                  approve it.
                </p>
              )}

              <div>
                <p className="text-xs font-semibold tracking-wide text-muted uppercase">
                  Review checklist
                </p>
                <ul className="mt-1.5 space-y-1 text-xs text-muted">
                  {CHECKLIST.map((item) => (
                    <li key={item}>☐ {item}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        open={Boolean(rejectApp)}
        onClose={() => setRejectApp(null)}
        title="Reject this application"
        description={rejectApp ? `${rejectApp.full_name} · ${rejectApp.email}` : undefined}
        size="md"
        footer={
          <>
            <Button variant="secondary" onClick={() => setRejectApp(null)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              loading={rejectMutation.isPending}
              disabled={rejectReason.trim().length < 5}
              onClick={() => {
                if (!rejectApp) return;
                rejectMutation.mutate({ id: rejectApp.id, reason: rejectReason.trim() });
              }}
            >
              Reject application
            </Button>
          </>
        }
      >
        <Field
          label="Reason"
          hint="The applicant sees this. The GCash reference stays claimed for the audit trail."
          required
        >
          {(ids) => (
            <Textarea
              {...ids}
              rows={4}
              value={rejectReason}
              onChange={(event) => setRejectReason(event.target.value)}
              placeholder="e.g. The receipt is a Maya transfer, not GCash."
            />
          )}
        </Field>
      </Modal>

      <ConfirmDialog
        open={Boolean(approveApp)}
        title="Activate organizer access?"
        message={`${approveApp?.full_name ?? 'This applicant'} gets the organizer role for 30 days. Only approve after every checklist item passes.`}
        confirmLabel="Approve and activate"
        loading={approveMutation.isPending}
        onCancel={() => setApproveApp(null)}
        onConfirm={() => approveApp && approveMutation.mutate(approveApp.id)}
      />

      <ConfirmDialog
        open={Boolean(releaseApp)}
        title="Release this GCash reference?"
        message={`This frees the reference and receipt hash for ${releaseApp?.full_name ?? 'the applicant'} to submit again. The action is audit-logged.`}
        confirmLabel="Release reference"
        loading={releaseMutation.isPending}
        onCancel={() => setReleaseApp(null)}
        onConfirm={() => releaseApp && releaseMutation.mutate(releaseApp.id)}
      />

      <ConfirmDialog
        open={Boolean(deleteApp)}
        title="Delete this application?"
        message={`This permanently removes ${deleteApp?.full_name ?? 'this applicant'}'s application, its GCash reference and the uploaded ID/receipt files. The account, payments and any active organizer access are kept.`}
        confirmLabel="Delete application"
        typedConfirmation={deleteApp?.status === 'paid' ? 'DELETE' : undefined}
        loading={deleteMutation.isPending}
        onCancel={() => setDeleteApp(null)}
        onConfirm={() => deleteApp && deleteMutation.mutate(deleteApp.id)}
      />
    </>
  );
}

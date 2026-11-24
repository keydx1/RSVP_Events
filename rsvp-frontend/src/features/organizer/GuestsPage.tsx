import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { BackLink } from '@/components/ui/BackLink';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Copy, Download, Pencil, Plus, Trash2, UserPlus, Users } from 'lucide-react';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { Button, LinkButton } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Field } from '@/components/ui/Field';
import { Input } from '@/components/ui/Input';
import { NumberInput } from '@/components/ui/NumberInput';
import { Select } from '@/components/ui/Select';
import { Modal } from '@/components/ui/Modal';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { SearchInput } from '@/components/ui/SearchInput';
import { EmptyState, ErrorState, TableSkeleton } from '@/components/ui/States';
import { Pagination } from '@/components/ui/Pagination';
import { Table, TBody, TD, TH, THead, TR } from '@/components/ui/Table';
import {
  addGuestCompanion,
  createGuest,
  deleteGuest,
  deleteGuestCompanion,
  guestExportUrl,
  listGuests,
  updateGuest,
  updateGuestCompanion,
  type CompanionPayload,
  type GuestPayload,
} from '@/api/organizer';
import { toApiError } from '@/api/client';
import { useDebounce } from '@/hooks/useDebounce';
import { usePagination } from '@/hooks/usePagination';
import { QUERY_KEYS } from '@/lib/constants';
import { toast } from '@/stores/toastStore';
import { RSVP_STATUSES, RSVP_STATUS_LABELS, RSVP_STATUS_TONE, type RsvpStatus } from '@/types/enums';
import type { Guest, RsvpCompanion } from '@/types/models';

const EMPTY: GuestPayload = { name: '', email: '', phone: '', group_name: '', plus_ones_allowed: 0 };

/** Seats this guest's party needs: the RSVP count, or 1 + named companions. */
function partySize(guest: Guest): number {
  const named = 1 + (guest.companions?.length ?? 0);
  return guest.rsvp?.status === 'confirmed' ? Math.max(guest.rsvp.guest_count, named) : named;
}

export function GuestsPage() {
  const { id } = useParams<{ id: string }>();
  const eventId = id ?? '';
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [rsvpStatus, setRsvpStatus] = useState<'' | RsvpStatus>('');
  const { page, setPage, perPage } = usePagination(25);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Guest | null>(null);
  const [form, setForm] = useState<GuestPayload>(EMPTY);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Guest | null>(null);

  // Companion management modal: view, add, edit and remove plus-ones.
  const [companionGuest, setCompanionGuest] = useState<Guest | null>(null);
  const [companionError, setCompanionError] = useState<string | null>(null);
  const [companionForm, setCompanionForm] = useState<{
    id: number | null;
    name: string;
    email: string;
    phone: string;
    dietary_restrictions: string;
  }>({ id: null, name: '', email: '', phone: '', dietary_restrictions: '' });

  const debouncedSearch = useDebounce(search);
  const params = {
    page,
    per_page: perPage,
    search: debouncedSearch || undefined,
    rsvp_status: rsvpStatus || undefined,
  };

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: QUERY_KEYS.organizerGuests(eventId, params),
    queryFn: () => listGuests(eventId, params),
    enabled: Boolean(eventId),
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['organizer', 'event', eventId] });

  const saveMutation = useMutation({
    mutationFn: () =>
      editing ? updateGuest(eventId, editing.id, form) : createGuest(eventId, form),
    onSuccess: () => {
      toast.success(editing ? 'Guest updated.' : 'Guest added.');
      close();
      void invalidate();
    },
    onError: (error) => {
      const apiError = toApiError(error);
      setFieldError(apiError.errors.name?.[0] ?? apiError.errors.email?.[0] ?? apiError.message);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (guestId: number) => deleteGuest(eventId, guestId),
    onSuccess: () => {
      toast.success('Guest removed.');
      setPendingDelete(null);
      void invalidate();
    },
    onError: (error) => toast.error(toApiError(error).message),
  });

  const saveCompanionMutation = useMutation({
    mutationFn: () => {
      if (!companionGuest) throw new Error('Choose a guest first.');

      const payload: CompanionPayload = {
        name: companionForm.name.trim(),
        email: companionForm.email.trim() || null,
        phone: companionForm.phone.trim() || null,
        dietary_restrictions: companionForm.dietary_restrictions.trim() || null,
      };

      return companionForm.id
        ? updateGuestCompanion(eventId, companionForm.id, payload)
        : addGuestCompanion(eventId, companionGuest.id, payload);
    },
    onSuccess: (guest) => {
      toast.success(companionForm.id ? 'Companion updated.' : 'Companion added.');
      setCompanionGuest(guest);
      setCompanionForm({ id: null, name: '', email: '', phone: '', dietary_restrictions: '' });
      setCompanionError(null);
      void queryClient.invalidateQueries({ queryKey: ['organizer', 'event', eventId] });
    },
    onError: (error) => setCompanionError(toApiError(error).message),
  });

  const removeCompanionMutation = useMutation({
    mutationFn: (companionId: number) => deleteGuestCompanion(eventId, companionId),
    onSuccess: () => {
      toast.success('Companion removed.');
      setCompanionGuest(null);
      void queryClient.invalidateQueries({ queryKey: ['organizer', 'event', eventId] });
    },
    onError: (error) => setCompanionError(toApiError(error).message),
  });

  function openCreate() {
    setForm(EMPTY);
    setEditing(null);
    setFieldError(null);
    setFormOpen(true);
  }

  function openEdit(guest: Guest) {
    setForm({
      name: guest.name,
      email: guest.email ?? '',
      phone: guest.phone ?? '',
      group_name: guest.group_name ?? '',
      plus_ones_allowed: guest.plus_ones_allowed,
    });
    setEditing(guest);
    setFieldError(null);
    setFormOpen(true);
  }

  function close() {
    setFormOpen(false);
    setEditing(null);
    setFieldError(null);
  }

  function openCompanions(guest: Guest) {
    setCompanionGuest(guest);
    setCompanionError(null);
    setCompanionForm({ id: null, name: '', email: '', phone: '', dietary_restrictions: '' });
  }

  function editCompanion(companion: RsvpCompanion) {
    setCompanionForm({
      id: companion.id,
      name: companion.name,
      email: companion.email ?? '',
      phone: companion.phone ?? '',
      dietary_restrictions: companion.dietary_restrictions ?? '',
    });
    setCompanionError(null);
  }

  async function copyInvitation(guest: Guest) {
    const url = `${window.location.origin}/guest/${guest.invitation_token}/invitation`;
    try {
      await navigator.clipboard.writeText(url);
      toast.success('Invitation link copied.');
    } catch {
      toast.info(url);
    }
  }

  return (
    <>
      <PageHeader
        title="Guests"
        description="Everyone invited to this event, with their RSVP status."
        breadcrumb={<BackLink to={`/organizer/events/${eventId}`} label="Back to event" />}
        actions={
          <>
            <Button
              variant="secondary"
              onClick={() => window.location.assign(guestExportUrl(eventId))}
              icon={<Download size={15} aria-hidden="true" />}
            >
              Export CSV
            </Button>
            <LinkButton
              to={`/organizer/events/${eventId}/guests/import`}
              variant="secondary"
            >
              Import CSV
            </LinkButton>
            <Button onClick={openCreate} icon={<Plus size={16} aria-hidden="true" />}>
              Add guest
            </Button>
          </>
        }
      />

      <Card className="p-4">
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <SearchInput value={search} onChange={setSearch} placeholder="Search name or email…" />
          <Select
            value={rsvpStatus}
            onChange={(event) => {
              setRsvpStatus(event.target.value as '' | RsvpStatus);
              setPage(1);
            }}
            aria-label="Filter by RSVP status"
            className="sm:max-w-[12rem]"
          >
            <option value="">Any RSVP status</option>
            {RSVP_STATUSES.map((value) => (
              <option key={value} value={value}>
                {RSVP_STATUS_LABELS[value]}
              </option>
            ))}
          </Select>
        </div>

        {isLoading ? (
          <TableSkeleton columns={6} />
        ) : isError ? (
          <ErrorState onRetry={() => void refetch()} />
        ) : !data?.items.length ? (
          <EmptyState
            title="No guests yet"
            description="Add guests one by one, or import a CSV file."
            icon={<UserPlus size={22} aria-hidden="true" />}
            action={<Button onClick={openCreate}>Add guest</Button>}
          />
        ) : (
          <>
            <Table>
              <THead>
                <TH>Guest No.</TH>
                <TH>Guest</TH>
                <TH className="hidden md:table-cell">Group</TH>
                <TH>Party</TH>
                <TH>RSVP</TH>
                <TH className="hidden md:table-cell">Invited</TH>
                <TH className="text-right">Actions</TH>
              </THead>
              <TBody>
                {data.items.map((guest) => (
                  <TR key={guest.id}>
                    <TD className="whitespace-nowrap font-mono text-xs text-muted">
                      {guest.guest_number ?? '—'}
                    </TD>
                    <TD>
                      <span className="block font-medium">{guest.name}</span>
                      <span className="block text-xs text-muted">{guest.email ?? guest.phone ?? '—'}</span>
                    </TD>
                    <TD className="hidden text-sm md:table-cell">{guest.group_name ?? '—'}</TD>
                    <TD>
                      <span className="block text-sm font-medium">
                        {partySize(guest)} seat
                        {partySize(guest) === 1 ? '' : 's'}
                      </span>
                      {guest.companions?.length ? (
                        <span className="block max-w-[190px] truncate text-xs text-muted" title={guest.companions.map((c) => c.name).join(', ')}>
                          with {guest.companions.map((c) => c.name).join(', ')}
                        </span>
                      ) : (
                        <span className="block text-xs text-muted">
                          Up to {guest.companion_limit ?? guest.plus_ones_allowed} plus-one
                          {(guest.companion_limit ?? guest.plus_ones_allowed) === 1 ? '' : 's'}
                        </span>
                      )}
                    </TD>
                    <TD>
                      {guest.rsvp ? (
                        <Badge tone={RSVP_STATUS_TONE[guest.rsvp.status]}>
                          {RSVP_STATUS_LABELS[guest.rsvp.status]}
                        </Badge>
                      ) : (
                        <Badge tone="neutral">No response</Badge>
                      )}
                    </TD>
                    <TD className="hidden md:table-cell">
                      {guest.invited_at ? (
                        <Badge tone="success">Sent</Badge>
                      ) : (
                        <span className="text-xs text-muted">Not yet</span>
                      )}
                    </TD>
                    <TD>
                      <div className="flex justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => void copyInvitation(guest)}
                          aria-label={`Copy invitation link for ${guest.name}`}
                          className="rounded-[var(--radius-sm)] p-1.5 text-muted hover:bg-surface hover:text-ink"
                        >
                          <Copy size={15} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openCompanions(guest)}
                          aria-label={`Manage companions for ${guest.name}`}
                          className="rounded-[var(--radius-sm)] p-1.5 text-muted hover:bg-surface hover:text-ink"
                        >
                          <Users size={15} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(guest)}
                          aria-label={`Edit ${guest.name}`}
                          className="rounded-[var(--radius-sm)] p-1.5 text-muted hover:bg-surface hover:text-ink"
                        >
                          <Pencil size={15} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setPendingDelete(guest)}
                          aria-label={`Remove ${guest.name}`}
                          className="rounded-[var(--radius-sm)] p-1.5 text-muted hover:bg-danger-bg hover:text-danger"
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

      <Modal
        open={formOpen}
        onClose={close}
        title={editing ? 'Edit guest' : 'Add guest'}
        footer={
          <>
            <Button variant="secondary" onClick={close}>
              Cancel
            </Button>
            <Button onClick={() => saveMutation.mutate()} loading={saveMutation.isPending}>
              {editing ? 'Save changes' : 'Add guest'}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label="Full name" error={fieldError} required>
            {(ids) => (
              <Input {...ids} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
            )}
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Email">
              {(ids) => (
                <Input
                  {...ids}
                  type="email"
                  value={form.email ?? ''}
                  onChange={(event) => setForm({ ...form, email: event.target.value })}
                />
              )}
            </Field>
            <Field label="Phone">
              {(ids) => (
                <Input
                  {...ids}
                  type="tel"
                  value={form.phone ?? ''}
                  onChange={(event) => setForm({ ...form, phone: event.target.value })}
                />
              )}
            </Field>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Group">
              {(ids) => (
                <Input
                  {...ids}
                  value={form.group_name ?? ''}
                  placeholder="Family, Friends, Work…"
                  onChange={(event) => setForm({ ...form, group_name: event.target.value })}
                />
              )}
            </Field>
            <Field label="Plus ones allowed" hint="Extra seats this guest may bring.">
              {(ids) => (
                <NumberInput
                  {...ids}
                  min={0}
                  max={20}
                  value={form.plus_ones_allowed ?? 0}
                  onValueChange={(value) => setForm({ ...form, plus_ones_allowed: value })}
                />
              )}
            </Field>
          </div>
        </div>
      </Modal>

      <Modal
        open={Boolean(companionGuest)}
        onClose={() => setCompanionGuest(null)}
        title={`Companions · ${companionGuest?.name ?? ''}`}
        description={
          companionGuest && (companionGuest.companion_limit ?? 0) === 0
            ? 'Plus-ones are disabled for this event. Enable them in Theme & template.'
            : `Up to ${companionGuest?.companion_limit ?? 0} companion(s) for this invitation. They count towards attendance and seating.`
        }
        footer={
          <Button variant="secondary" onClick={() => setCompanionGuest(null)}>
            Close
          </Button>
        }
      >
        <div className="space-y-4">
          {companionError && (
            <div role="alert" className="rounded-[var(--radius-sm)] bg-danger-bg p-3 text-sm text-danger">
              {companionError}
            </div>
          )}

          {companionGuest?.companions?.length ? (
            <ul className="space-y-2">
              {companionGuest.companions.map((companion) => (
                <li
                  key={companion.id}
                  className="flex items-start justify-between gap-2 rounded-[var(--radius-sm)] border border-line p-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{companion.name}</p>
                    <p className="rsvp-hint truncate">
                      {[companion.email, companion.phone].filter(Boolean).join(' · ') || 'No contact details'}
                    </p>
                    {companion.dietary_restrictions && (
                      <p className="rsvp-hint truncate">Dietary: {companion.dietary_restrictions}</p>
                    )}
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <button
                      type="button"
                      onClick={() => editCompanion(companion)}
                      aria-label={`Edit ${companion.name}`}
                      className="rounded-[var(--radius-sm)] p-1.5 text-muted hover:bg-surface hover:text-ink"
                    >
                      <Pencil size={14} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeCompanionMutation.mutate(companion.id)}
                      aria-label={`Remove ${companion.name}`}
                      className="rounded-[var(--radius-sm)] p-1.5 text-muted hover:bg-danger-bg hover:text-danger"
                    >
                      <Trash2 size={14} aria-hidden="true" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="rsvp-hint">No companions registered yet.</p>
          )}

          <div className="space-y-3 border-t border-line pt-4">
            <p className="rsvp-label">{companionForm.id ? 'Edit companion' : 'Add a companion'}</p>
            <Field label="Full name" required>
              {(ids) => (
                <Input
                  {...ids}
                  value={companionForm.name}
                  maxLength={180}
                  onChange={(event) => setCompanionForm({ ...companionForm, name: event.target.value })}
                />
              )}
            </Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Email">
                {(ids) => (
                  <Input
                    {...ids}
                    type="email"
                    value={companionForm.email}
                    onChange={(event) => setCompanionForm({ ...companionForm, email: event.target.value })}
                  />
                )}
              </Field>
              <Field label="Phone">
                {(ids) => (
                  <Input
                    {...ids}
                    type="tel"
                    value={companionForm.phone}
                    onChange={(event) => setCompanionForm({ ...companionForm, phone: event.target.value })}
                  />
                )}
              </Field>
            </div>
            <Field label="Dietary restrictions">
              {(ids) => (
                <Input
                  {...ids}
                  value={companionForm.dietary_restrictions}
                  onChange={(event) =>
                    setCompanionForm({ ...companionForm, dietary_restrictions: event.target.value })
                  }
                />
              )}
            </Field>
            <div className="flex flex-wrap gap-2">
              <Button
                onClick={() => saveCompanionMutation.mutate()}
                loading={saveCompanionMutation.isPending}
                disabled={
                  companionForm.name.trim().length < 2 ||
                  (companionGuest?.companion_limit ?? 0) === 0 ||
                  (!companionForm.id &&
                    (companionGuest?.companions?.length ?? 0) >= (companionGuest?.companion_limit ?? 0))
                }
              >
                {companionForm.id ? 'Save companion' : 'Add companion'}
              </Button>
              {companionForm.id && (
                <Button
                  variant="secondary"
                  onClick={() =>
                    setCompanionForm({ id: null, name: '', email: '', phone: '', dietary_restrictions: '' })
                  }
                >
                  Cancel edit
                </Button>
              )}
            </div>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Remove this guest?"
        message={`${pendingDelete?.name ?? ''} and their RSVP will be deleted.`}
        confirmLabel="Remove guest"
        loading={deleteMutation.isPending}
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => pendingDelete && deleteMutation.mutate(pendingDelete.id)}
      />
    </>
  );
}

import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, LayoutGrid, Pencil, Plus, Printer, Trash2, Users, Wand2, X } from 'lucide-react';
import { BackLink } from '@/components/ui/BackLink';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card, CardHeader, StatCard } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { Input } from '@/components/ui/Input';
import { SearchInput } from '@/components/ui/SearchInput';
import { Select } from '@/components/ui/Select';
import { Modal } from '@/components/ui/Modal';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/States';
import {
  assignSeat,
  autoAssignSeating,
  createGuest,
  createSeatingTable,
  deleteSeatingTable,
  fetchSeating,
  removeSeat,
  seatingExportUrl,
  updateSeatingTable,
  type GuestPayload,
  type SeatingTablePayload,
} from '@/api/organizer';
import { toApiError } from '@/api/client';
import { QUERY_KEYS } from '@/lib/constants';
import { cn } from '@/components/ui/cn';
import { toast } from '@/stores/toastStore';
import {
  RSVP_STATUS_LABELS,
  RSVP_STATUS_TONE,
  type RsvpStatus,
} from '@/types/enums';
import type { SeatingState, SeatingTable, SeatingTableShape } from '@/types/models';

interface TableForm {
  name: string;
  capacity: string;
  notes: string;
  shape: SeatingTableShape;
}

const EMPTY_FORM: TableForm = { name: '', capacity: '8', notes: '', shape: 'round' };

/** Escape banner/guest text before it is written into a print window. */
function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character] ?? character,
  );
}

/**
 * Seating arrangement management (tables, assignments and the live overview).
 *
 * The server returns the complete seating state from every mutation, so the
 * page never has to stitch a change together locally — assign, move, unseat,
 * delete a table and the counters above redraw from the same response.
 */
export function SeatingPage() {
  const { id } = useParams<{ id: string }>();
  const eventId = id ?? '';

  return (
    <>
      <PageHeader
        title="Seating arrangement"
        description="Build tables, seat guests and watch the room fill up."
        breadcrumb={<BackLink to={`/organizer/events/${eventId}`} label="Back to event" />}
      />
      <SeatingPanel eventId={eventId} />
    </>
  );
}

/**
 * The seating workspace for one event. It lives in its own component so the
 * Themes library can embed the same tool (with an event picker) without a
 * second copy of the tables, assignments and overview logic.
 */
export function SeatingPanel({ eventId }: { eventId: string }) {
  const queryClient = useQueryClient();
  const seatingKey = QUERY_KEYS.organizerSeating(eventId);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<SeatingTable | null>(null);
  const [form, setForm] = useState<TableForm>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<SeatingTable | null>(null);
  const [dragGuestId, setDragGuestId] = useState<number | null>(null);
  const [draft, setDraft] = useState({ guestId: '', tableId: '', seat: '' });
  const [guestFormOpen, setGuestFormOpen] = useState(false);
  const [guestForm, setGuestForm] = useState({
    name: '',
    email: '',
    phone: '',
    plus_ones_allowed: '0',
  });
  const [guestError, setGuestError] = useState<string | null>(null);
  const [guestQuery, setGuestQuery] = useState('');

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: seatingKey,
    queryFn: () => fetchSeating(eventId),
    enabled: Boolean(eventId),
  });

  const applyState = (state: SeatingState) => queryClient.setQueryData(seatingKey, state);

  const createMutation = useMutation({
    mutationFn: (payload: SeatingTablePayload) => createSeatingTable(eventId, payload),
    onSuccess: (state) => {
      applyState(state);
      toast.success('Table added.');
      closeForm();
    },
    onError: (error) => setFormError(toApiError(error).message),
  });

  const updateMutation = useMutation({
    mutationFn: ({ tableId, payload }: { tableId: number; payload: SeatingTablePayload }) =>
      updateSeatingTable(eventId, tableId, payload),
    onSuccess: (state) => {
      applyState(state);
      toast.success('Table updated.');
      closeForm();
    },
    onError: (error) => setFormError(toApiError(error).message),
  });

  const deleteMutation = useMutation({
    mutationFn: (tableId: number) => deleteSeatingTable(eventId, tableId),
    onSuccess: (state) => {
      applyState(state);
      toast.success('Table deleted. Its guests are unassigned.');
      setPendingDelete(null);
    },
    onError: (error) => toast.error(toApiError(error).message),
  });

  const assignMutation = useMutation({
    mutationFn: (payload: { guest_id: number; seating_table_id: number; seat_number?: number | null }) =>
      assignSeat(eventId, payload),
    onSuccess: (state, variables) => {
      applyState(state);
      const table = state.tables.find((item) => item.id === variables.seating_table_id);
      toast.success(`Guest seated${table ? ` at ${table.name}` : ''}.`);
      setDraft({ guestId: '', tableId: '', seat: '' });
      setDragGuestId(null);
    },
    onError: (error) => toast.error(toApiError(error).message),
  });

  /*
   * Add a guest without leaving the seating screen. The new guest joins the
   * unassigned pool, so the state is refetched before the picker selects them —
   * otherwise the dropdown would hold a value with no matching option yet.
   */
  const addGuestMutation = useMutation({
    mutationFn: (payload: GuestPayload) => createGuest(eventId, payload),
    onSuccess: async (guest) => {
      toast.success(`${guest.name} added. Choose a table to seat them.`);
      closeGuestForm();

      const state = await fetchSeating(eventId);
      applyState(state);
      setDraft({ guestId: String(guest.id), tableId: '', seat: '' });
    },
    onError: (error) => {
      const apiError = toApiError(error);
      setGuestError(apiError.errors.name?.[0] ?? apiError.errors.email?.[0] ?? apiError.message);
    },
  });

  const unassignMutation = useMutation({
    mutationFn: (guestId: number) => removeSeat(eventId, guestId),
    onSuccess: (state) => {
      applyState(state);
      toast.success('Guest removed from the table.');
    },
    onError: (error) => toast.error(toApiError(error).message),
  });

  const autoAssignMutation = useMutation({
    mutationFn: () => autoAssignSeating(eventId),
    onSuccess: (state) => {
      applyState(state);
      toast.success('Confirmed guests seated automatically.');
    },
    onError: (error) => toast.error(toApiError(error).message),
  });

  function openCreate() {
    const nextNumber = (data?.tables.length ?? 0) + 1;
    setForm({ ...EMPTY_FORM, name: `Table ${nextNumber}` });
    setEditing(null);
    setFormError(null);
    setFormOpen(true);
  }

  function openEdit(table: SeatingTable) {
    setForm({
      name: table.name,
      capacity: String(table.capacity),
      notes: table.notes ?? '',
      shape: table.shape,
    });
    setEditing(table);
    setFormError(null);
    setFormOpen(true);
  }

  function closeForm() {
    setFormOpen(false);
    setEditing(null);
    setFormError(null);
  }

  function openGuestForm() {
    setGuestForm({ name: '', email: '', phone: '', plus_ones_allowed: '0' });
    setGuestError(null);
    setGuestFormOpen(true);
  }

  function closeGuestForm() {
    setGuestFormOpen(false);
    setGuestError(null);
  }

  function submitGuest() {
    if (guestForm.name.trim().length < 2) {
      setGuestError('Please enter a full name.');
      return;
    }

    setGuestError(null);
    addGuestMutation.mutate({
      name: guestForm.name.trim(),
      email: guestForm.email.trim() || null,
      phone: guestForm.phone.trim() || null,
      plus_ones_allowed: Math.max(0, Number(guestForm.plus_ones_allowed) || 0),
    });
  }

  function submitTable() {
    const name = form.name.trim();
    const capacity = Number(form.capacity);

    if (!name) {
      setFormError('Give the table a name, for example "Table 1".');
      return;
    }
    if (!Number.isFinite(capacity) || capacity < 1) {
      setFormError('Capacity must be at least 1 seat.');
      return;
    }

    const payload: SeatingTablePayload = {
      name,
      capacity: Math.floor(capacity),
      notes: form.notes.trim() || null,
      shape: form.shape,
    };

    if (editing) updateMutation.mutate({ tableId: editing.id, payload });
    else createMutation.mutate(payload);
  }

  function manualAssign() {
    const guestId = Number(draft.guestId);
    const tableId = Number(draft.tableId);

    if (!guestId || !tableId) {
      toast.info('Pick a guest and a table first.');
      return;
    }

    assignMutation.mutate({
      guest_id: guestId,
      seating_table_id: tableId,
      seat_number: draft.seat ? Number(draft.seat) : null,
    });
  }

  function dropOnTable(table: SeatingTable, guestId: number) {
    if (!guestId) return;
    assignMutation.mutate({ guest_id: guestId, seating_table_id: table.id });
  }

  /** Opens a print-ready seating sheet (tables, seats and every person). */
  function printSeating() {
    if (!data) return;

    const rows = data.tables
      .flatMap((table) =>
        (table.people ?? []).map(
          (person) => `<tr>
            <td>${escapeHtml(table.name)}</td>
            <td>${person.seat_number}</td>
            <td>${escapeHtml(person.guest_number ?? '—')}</td>
            <td>${escapeHtml(person.name)}${person.kind === 'companion' ? ' <em>(companion)</em>' : ''}</td>
            <td>${person.status}</td>
          </tr>`,
        ),
      )
      .join('');

    const win = window.open('', '_blank', 'width=900,height=700');
    if (!win) {
      toast.info('Allow pop-ups to print the seating plan.');
      return;
    }

    win.document.write(`<!doctype html>
      <html><head><title>Seating arrangement</title>
      <style>
        body{font-family:system-ui,sans-serif;padding:24px;color:#111}
        h1{font-size:20px;margin:0 0 4px}
        p{color:#555;margin:0 0 16px;font-size:12px}
        table{width:100%;border-collapse:collapse;font-size:12px}
        th,td{border-bottom:1px solid #ddd;padding:6px 8px;text-align:left}
        th{background:#f4f4f4}
      </style></head><body>
      <h1>Seating arrangement</h1>
      <p>${data.overview.assigned_guests} guests seated · ${data.overview.occupied_seats}/${data.overview.total_capacity} seats used</p>
      <table><thead><tr><th>Table</th><th>Seat</th><th>Guest No.</th><th>Name</th><th>Status</th></tr></thead><tbody>${rows}</tbody></table>
      </body></html>`);
    win.document.close();
    win.focus();
    win.print();
  }

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-9 w-72" />
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <Skeleton key={index} className="h-24" />
          ))}
        </div>
        <Skeleton className="h-64" />
      </div>
    );
  }

  if (isError || !data) {
    return <ErrorState title="Seating could not be loaded" onRetry={() => void refetch()} />;
  }

  const { tables, unassigned_guests: unassigned, overview } = data;

  /*
   * The picker covers every guest, not just the unassigned pool: choosing
   * someone who already has a table moves them. Seated guests come from the
   * table assignments, so the list is built from the same state the room map
   * renders.
   */
  const seatedDirectory = new Map<
    number,
    { id: number; name: string; guest_number: string | null; table: string | null }
  >();

  for (const table of tables) {
    for (const assignment of table.assignments) {
      if (seatedDirectory.has(assignment.guest_id)) continue;
      seatedDirectory.set(assignment.guest_id, {
        id: assignment.guest_id,
        name: assignment.guest_name,
        guest_number: assignment.guest_number,
        table: table.name,
      });
    }
  }

  for (const guest of unassigned) {
    seatedDirectory.set(guest.id, {
      id: guest.id,
      name: guest.name,
      guest_number: guest.guest_number,
      table: null,
    });
  }

  const guestDirectory = [...seatedDirectory.values()].sort((a, b) => a.name.localeCompare(b.name));
  const guestNeedle = guestQuery.trim().toLowerCase();
  const guestOptions = guestNeedle
    ? guestDirectory.filter(
        (guest) =>
          guest.name.toLowerCase().includes(guestNeedle) ||
          (guest.guest_number ?? '').toLowerCase().includes(guestNeedle),
      )
    : guestDirectory;
  const selectedGuest = guestDirectory.find((guest) => String(guest.id) === draft.guestId) ?? null;
  const utilization = Math.min(100, Math.max(0, overview.utilization));

  return (
    <>
      {/* Overview — every number is calculated from actual seating records. */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard label="Total tables" value={overview.total_tables} icon={<LayoutGrid size={18} aria-hidden="true" />} />
        <StatCard label="Total seating capacity" value={overview.total_capacity} tone="info" />
        <StatCard label="Occupied seats" value={overview.occupied_seats} tone="success" />
        <StatCard label="Available seats" value={overview.available_seats} />
        <StatCard label="Assigned guests" value={overview.assigned_guests} icon={<Users size={18} aria-hidden="true" />} />
        <StatCard
          label="Unassigned guests"
          value={overview.unassigned_guests}
          tone={overview.unassigned_guests > 0 ? 'mark' : 'default'}
        />
      </div>

      <Card className="mt-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-lg font-bold">Seating utilisation</h3>
            <p className="rsvp-hint">Occupied seats ÷ total capacity.</p>
          </div>
          <div className="flex items-center gap-2">
            <Badge tone={overview.fully_occupied_tables > 0 ? 'mark' : 'neutral'}>
              {overview.fully_occupied_tables} full {overview.fully_occupied_tables === 1 ? 'table' : 'tables'}
            </Badge>
            <Badge tone={utilization >= 100 ? 'mark' : 'success'}>{overview.utilization}%</Badge>
          </div>
        </div>
        <div
          role="progressbar"
          aria-label="Seating utilisation"
          aria-valuenow={overview.utilization}
          aria-valuemin={0}
          aria-valuemax={100}
          className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-bg"
        >
          <div className="h-full rounded-full bg-primary-strong transition-[width] duration-300" style={{ width: `${utilization}%` }} />
        </div>
      </Card>

      <div className="mt-5 grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(280px,1fr)]">
        <div className="space-y-4">
          <CardHeader
            title="Tables"
            description="Drop a guest card onto a table, or use the assignment panel."
            className="mb-0"
            actions={
              <div className="flex flex-wrap items-center gap-1.5">
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => autoAssignMutation.mutate()}
                  loading={autoAssignMutation.isPending}
                  disabled={!tables.length}
                  icon={<Wand2 size={14} aria-hidden="true" />}
                >
                  Auto-assign
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => window.location.assign(seatingExportUrl(eventId))}
                  icon={<Download size={14} aria-hidden="true" />}
                >
                  Export
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={printSeating}
                  icon={<Printer size={14} aria-hidden="true" />}
                >
                  Print
                </Button>
                <Button size="sm" onClick={openCreate} icon={<Plus size={14} aria-hidden="true" />}>
                  Add table
                </Button>
              </div>
            }
          />

          {!tables.length ? (
            <Card>
              <EmptyState
                title="No tables yet"
                description="Add the first table, set how many seats it has, then start seating guests."
                action={<Button onClick={openCreate}>Add table</Button>}
              />
            </Card>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {tables.map((table) => {
                const tone = table.is_full ? 'mark' : table.occupied_seats > 0 ? 'info' : 'neutral';
                return (
                  <div
                    key={table.id}
                    onDragOver={(event) => {
                      if (!dragGuestId) return;
                      event.preventDefault();
                      event.dataTransfer.dropEffect = 'move';
                    }}
                    onDrop={(event) => {
                      event.preventDefault();
                      const raw = event.dataTransfer.getData('text/plain');
                      const dropped = Number(raw.replace('guest:', '')) || dragGuestId;
                      dropOnTable(table, dropped ?? 0);
                    }}
                  >
                    <Card
                      className={cn(
                        'h-full p-4 transition',
                        dragGuestId !== null && 'border-dashed border-primary-strong',
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="truncate font-display text-base font-bold">{table.name}</h3>
                          <p className="rsvp-hint">
                            {table.occupied_seats} taken · {table.available_seats} available ·{' '}
                            {table.shape ?? 'round'} table
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          <Badge tone={tone}>
                            {table.occupied_seats}/{table.capacity}
                          </Badge>
                          <button
                            type="button"
                            onClick={() => openEdit(table)}
                            aria-label={`Edit ${table.name}`}
                            className="rounded-[var(--radius-sm)] p-1.5 text-muted hover:bg-surface hover:text-ink"
                          >
                            <Pencil size={14} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setPendingDelete(table)}
                            aria-label={`Delete ${table.name}`}
                            className="rounded-[var(--radius-sm)] p-1.5 text-muted hover:bg-danger-bg hover:text-danger"
                          >
                            <Trash2 size={14} aria-hidden="true" />
                          </button>
                        </div>
                      </div>

                      {/* Seat map: every seat carries its own Available / Occupied / Reserved state. */}
                      <div className="mt-3 grid grid-cols-6 gap-1" aria-label={`${table.name} seat map`}>
                        {(table.seats ?? []).map((seat) => (
                          <span
                            key={seat.seat_number}
                            title={`Seat ${seat.seat_number} · ${seat.status}`}
                            className={cn(
                              'grid h-6 place-items-center rounded-[4px] text-[10px] font-semibold',
                              seat.status === 'occupied' && 'bg-primary-strong text-bg',
                              seat.status === 'reserved' && 'bg-mark text-mark-ink',
                              seat.status === 'available' && 'border border-line bg-bg text-muted',
                            )}
                          >
                            {seat.seat_number}
                          </span>
                        ))}
                      </div>
                      <p className="mt-1.5 flex flex-wrap gap-2 text-[10px] text-muted">
                        <span className="flex items-center gap-1">
                          <span aria-hidden="true" className="h-2 w-2 rounded-[2px] bg-primary-strong" /> Occupied
                        </span>
                        <span className="flex items-center gap-1">
                          <span aria-hidden="true" className="h-2 w-2 rounded-[2px] bg-mark" /> Reserved
                        </span>
                        <span className="flex items-center gap-1">
                          <span aria-hidden="true" className="h-2 w-2 rounded-[2px] border border-line bg-bg" /> Available
                        </span>
                      </p>

                      {table.people?.length ? (
                        <ul className="mt-3 space-y-1.5">
                          {table.people.map((person) => (
                            <li
                              key={`${person.kind}-${person.guest_id}-${person.seat_number}`}
                              draggable={person.kind === 'guest'}
                              onDragStart={(event) => {
                                if (person.kind !== 'guest') return;
                                event.dataTransfer.setData('text/plain', `guest:${person.guest_id}`);
                                event.dataTransfer.effectAllowed = 'move';
                                setDragGuestId(person.guest_id);
                              }}
                              onDragEnd={() => setDragGuestId(null)}
                              className={cn(
                                'flex items-center justify-between gap-2 rounded-[var(--radius-sm)] bg-bg px-2.5 py-1.5',
                                person.kind === 'guest' && 'cursor-grab active:cursor-grabbing',
                              )}
                            >
                              <span className="flex min-w-0 items-center gap-1.5">
                                <span className="w-10 shrink-0 font-mono text-[11px] text-muted">
                                  Seat {person.seat_number}
                                </span>
                                <span className="truncate text-sm font-medium">{person.name}</span>
                                {person.kind === 'companion' && (
                                  <Badge tone="info" className="text-[10px]">
                                    Companion
                                  </Badge>
                                )}
                                {person.status === 'reserved' && (
                                  <Badge tone="mark" className="text-[10px]">
                                    Reserved
                                  </Badge>
                                )}
                              </span>
                              {person.kind === 'guest' ? (
                                <button
                                  type="button"
                                  onClick={() => unassignMutation.mutate(person.guest_id)}
                                  aria-label={`Remove ${person.name} and their party from ${table.name}`}
                                  className="shrink-0 rounded-[var(--radius-sm)] p-1 text-muted hover:bg-danger-bg hover:text-danger"
                                >
                                  <X size={13} aria-hidden="true" />
                                </button>
                              ) : (
                                <span className="w-6 shrink-0" aria-hidden="true" />
                              )}
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="rsvp-hint mt-3">No guests seated yet.</p>
                      )}

                      {table.notes && <p className="rsvp-hint mt-2 italic">{table.notes}</p>}
                    </Card>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader title="Assign a guest" description="Manual fallback if drag-and-drop is awkward." />
            <div className="space-y-3">
              <Field label="Guest">
                {(ids) => (
                  <div className="space-y-2">
                    <SearchInput
                      value={guestQuery}
                      onChange={setGuestQuery}
                      placeholder="Find a guest by name or number…"
                      label="Find a guest"
                    />
                    <Select
                      {...ids}
                      value={draft.guestId}
                      onChange={(event) => setDraft({ ...draft, guestId: event.target.value })}
                    >
                      <option value="">
                        {guestOptions.length ? 'Choose a guest…' : 'No guest matches that search'}
                      </option>
                      {guestOptions.map((guest) => (
                        <option key={guest.id} value={guest.id}>
                          {guest.guest_number ? `${guest.guest_number} · ` : ''}
                          {guest.name}
                          {guest.table ? ` — at ${guest.table}` : ' — unassigned'}
                        </option>
                      ))}
                    </Select>
                  </div>
                )}
              </Field>

              {selectedGuest?.table && (
                <p className="rsvp-hint">
                  {selectedGuest.name} is already at {selectedGuest.table}. Assigning will move them.
                </p>
              )}

              <Button
                size="sm"
                variant="ghost"
                onClick={openGuestForm}
                icon={<Plus size={14} aria-hidden="true" />}
              >
                Add a new guest
              </Button>

              <div className="grid grid-cols-[minmax(0,1fr)_5.5rem] gap-2">
                <Field label="Table">
                  {(ids) => (
                    <Select
                      {...ids}
                      value={draft.tableId}
                      onChange={(event) => setDraft({ ...draft, tableId: event.target.value })}
                    >
                      <option value="">Choose a table…</option>
                      {tables.map((table) => (
                        <option key={table.id} value={table.id} disabled={table.available_seats === 0}>
                          {table.name} · {table.available_seats} free
                        </option>
                      ))}
                    </Select>
                  )}
                </Field>
                <Field label="Seat">
                  {(ids) => (
                    <Input
                      {...ids}
                      type="number"
                      min={1}
                      placeholder="Auto"
                      value={draft.seat}
                      onChange={(event) => setDraft({ ...draft, seat: event.target.value })}
                    />
                  )}
                </Field>
              </div>

              <Button
                className="w-full"
                onClick={manualAssign}
                loading={assignMutation.isPending}
                disabled={!tables.length || !guestDirectory.length}
              >
                Assign to table
              </Button>
            </div>
          </Card>

          <Card>
            <CardHeader
              title="Unassigned guests"
              description="Drag a card onto a table, or seat them with the panel above."
              actions={<Badge tone={unassigned.length ? 'mark' : 'success'}>{unassigned.length}</Badge>}
            />
            {unassigned.length ? (
              <ul className="max-h-[26rem] space-y-2 overflow-y-auto pr-1">
                {unassigned.map((guest) => (
                  <li
                    key={guest.id}
                    draggable
                    onDragStart={(event) => {
                      event.dataTransfer.setData('text/plain', String(guest.id));
                      event.dataTransfer.effectAllowed = 'move';
                      setDragGuestId(guest.id);
                    }}
                    onDragEnd={() => setDragGuestId(null)}
                    className={cn(
                      'cursor-grab rounded-[var(--radius-sm)] border border-line bg-surface p-2.5 active:cursor-grabbing',
                      dragGuestId === guest.id && 'opacity-60',
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">
                          <span className="mr-1.5 font-mono text-[11px] text-muted">
                            {guest.guest_number ?? '—'}
                          </span>
                          {guest.name}
                        </p>
                        <p className="rsvp-hint truncate">
                          {guest.group_name ?? guest.email ?? 'No group'}
                          {guest.companions > 0
                            ? ` · +${guest.companions} companion(s)`
                            : ''}
                        </p>
                        {guest.companion_names && guest.companion_names.length > 0 && (
                          <p className="rsvp-hint truncate" title={guest.companion_names.join(', ')}>
                            with {guest.companion_names.join(', ')}
                          </p>
                        )}
                      </div>
                      {guest.rsvp_status ? (
                        <Badge tone={RSVP_STATUS_TONE[guest.rsvp_status as RsvpStatus]}>
                          {RSVP_STATUS_LABELS[guest.rsvp_status as RsvpStatus]}
                        </Badge>
                      ) : (
                        <Badge tone="neutral">No response</Badge>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="rsvp-hint">Every guest is seated. Nice work.</p>
            )}
          </Card>
        </div>
      </div>

      <Modal
        open={formOpen}
        onClose={closeForm}
        title={editing ? 'Edit table' : 'Add table'}
        description="Set the table number and how many seats it holds."
        footer={
          <>
            <Button variant="secondary" onClick={closeForm}>
              Cancel
            </Button>
            <Button
              onClick={submitTable}
              loading={createMutation.isPending || updateMutation.isPending}
            >
              {editing ? 'Save changes' : 'Add table'}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          {formError && (
            <div role="alert" className="rounded-[var(--radius-sm)] bg-danger-bg p-3 text-sm text-danger">
              {formError}
            </div>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Table name" required>
              {(ids) => (
                <Input
                  {...ids}
                  value={form.name}
                  maxLength={60}
                  placeholder="Table 1"
                  onChange={(event) => setForm({ ...form, name: event.target.value })}
                />
              )}
            </Field>
            <Field label="Seats" hint="Capacity of this table." required>
              {(ids) => (
                <Input
                  {...ids}
                  type="number"
                  min={1}
                  max={200}
                  value={form.capacity}
                  onChange={(event) => setForm({ ...form, capacity: event.target.value })}
                />
              )}
            </Field>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Table shape" hint="Drives the seating chart layout.">
              {(ids) => (
                <Select
                  {...ids}
                  value={form.shape}
                  onChange={(event) =>
                    setForm({ ...form, shape: event.target.value as SeatingTableShape })
                  }
                >
                  <option value="round">Round table</option>
                  <option value="rectangular">Rectangular table</option>
                  <option value="individual">Individual seating</option>
                </Select>
              )}
            </Field>
            <Field label="Notes">
              {(ids) => (
                <Input
                  {...ids}
                  value={form.notes}
                  maxLength={160}
                  placeholder="Near the stage, family table…"
                  onChange={(event) => setForm({ ...form, notes: event.target.value })}
                />
              )}
            </Field>
          </div>
        </div>
      </Modal>

      <Modal
        open={guestFormOpen}
        onClose={closeGuestForm}
        title="Add guest"
        description="The guest joins the unassigned list and can be seated right away."
        footer={
          <>
            <Button variant="secondary" onClick={closeGuestForm}>
              Cancel
            </Button>
            <Button
              onClick={submitGuest}
              loading={addGuestMutation.isPending}
              icon={<Plus size={16} aria-hidden="true" />}
            >
              Add guest
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          {guestError && (
            <div role="alert" className="rounded-[var(--radius-sm)] bg-danger-bg p-3 text-sm text-danger">
              {guestError}
            </div>
          )}

          <Field label="Full name" required>
            {(ids) => (
              <Input
                {...ids}
                value={guestForm.name}
                autoComplete="off"
                onChange={(inputEvent) => setGuestForm({ ...guestForm, name: inputEvent.target.value })}
              />
            )}
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Email">
              {(ids) => (
                <Input
                  {...ids}
                  type="email"
                  autoComplete="off"
                  value={guestForm.email}
                  onChange={(inputEvent) => setGuestForm({ ...guestForm, email: inputEvent.target.value })}
                />
              )}
            </Field>
            <Field label="Phone">
              {(ids) => (
                <Input
                  {...ids}
                  type="tel"
                  autoComplete="off"
                  value={guestForm.phone}
                  onChange={(inputEvent) => setGuestForm({ ...guestForm, phone: inputEvent.target.value })}
                />
              )}
            </Field>
          </div>

          <Field label="Plus ones allowed" hint="0 means the event's plus-one policy applies.">
            {(ids) => (
              <Input
                {...ids}
                type="number"
                min={0}
                max={20}
                value={guestForm.plus_ones_allowed}
                onChange={(inputEvent) =>
                  setGuestForm({ ...guestForm, plus_ones_allowed: inputEvent.target.value })
                }
              />
            )}
          </Field>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Delete this table?"
        message={`"${pendingDelete?.name ?? ''}" will be removed and its guests returned to the unassigned list.`}
        confirmLabel="Delete"
        loading={deleteMutation.isPending}
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => pendingDelete && deleteMutation.mutate(pendingDelete.id)}
      />
    </>
  );
}

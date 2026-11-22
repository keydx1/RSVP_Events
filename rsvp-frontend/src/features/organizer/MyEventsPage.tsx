import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Copy, Pencil, Plus, Send, Trash2 } from 'lucide-react';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { Button, LinkButton } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Select } from '@/components/ui/Select';
import { SearchInput } from '@/components/ui/SearchInput';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyState, ErrorState, TableSkeleton } from '@/components/ui/States';
import { Pagination } from '@/components/ui/Pagination';
import { Table, TBody, TD, TH, THead, TR } from '@/components/ui/Table';
import { deleteEvent, duplicateEvent, listEvents, publishEvent } from '@/api/organizer';
import { toApiError } from '@/api/client';
import { useDebounce } from '@/hooks/useDebounce';
import { usePagination } from '@/hooks/usePagination';
import { QUERY_KEYS } from '@/lib/constants';
import { formatDate } from '@/lib/formatters';
import { toast } from '@/stores/toastStore';
import { EVENT_STATUSES, EVENT_STATUS_LABELS, EVENT_STATUS_TONE, type EventStatus } from '@/types/enums';
import type { Event } from '@/types/models';

export function MyEventsPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<'' | EventStatus>('');
  const { page, setPage, perPage } = usePagination();
  const [pendingDelete, setPendingDelete] = useState<Event | null>(null);

  const debouncedSearch = useDebounce(search);
  const params = { page, per_page: perPage, search: debouncedSearch || undefined, status: status || undefined };

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: QUERY_KEYS.organizerEvents(params),
    queryFn: () => listEvents(params),
  });

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ['organizer', 'events'] });
    void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.organizerDashboard });
  };

  const publishMutation = useMutation({
    mutationFn: (id: number) => publishEvent(id),
    onSuccess: (event) => {
      toast.success(`"${event.title}" is now published.`);
      void invalidate();
    },
    onError: (error) => toast.error(toApiError(error).message),
  });

  const duplicateMutation = useMutation({
    mutationFn: (id: number) => duplicateEvent(id),
    onSuccess: (event) => {
      toast.success(`Duplicated as "${event.title}".`);
      void invalidate();
    },
    onError: (error) => toast.error(toApiError(error).message),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => deleteEvent(id),
    onSuccess: () => {
      toast.success('Event deleted.');
      setPendingDelete(null);
      void invalidate();
    },
    onError: (error) => toast.error(toApiError(error).message),
  });

  return (
    <>
      <PageHeader
        title="My events"
        description="Draft, publish and manage everything you organize."
        actions={
          <LinkButton to="/organizer/events/new" icon={<Plus size={16} aria-hidden="true" />}>
            New event
          </LinkButton>
        }
      />

      <Card className="p-4">
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <SearchInput value={search} onChange={setSearch} placeholder="Search your events…" />
          <Select
            value={status}
            onChange={(event) => {
              setStatus(event.target.value as '' | EventStatus);
              setPage(1);
            }}
            aria-label="Filter by status"
            className="sm:max-w-[12rem]"
          >
            <option value="">All statuses</option>
            {EVENT_STATUSES.map((value) => (
              <option key={value} value={value}>
                {EVENT_STATUS_LABELS[value]}
              </option>
            ))}
          </Select>
        </div>

        {isLoading ? (
          <TableSkeleton columns={5} />
        ) : isError ? (
          <ErrorState onRetry={() => void refetch()} />
        ) : !data?.items.length ? (
          <EmptyState
            title="No events yet"
            description="Create your first event, then add guests and send invitations."
            action={<LinkButton to="/organizer/events/new">Create an event</LinkButton>}
          />
        ) : (
          <>
            <Table>
              <THead>
                <TH>Event</TH>
                <TH>Starts</TH>
                <TH className="hidden md:table-cell">Guests</TH>
                <TH className="hidden md:table-cell">RSVPs</TH>
                <TH>Status</TH>
                <TH className="text-right">Actions</TH>
              </THead>
              <TBody>
                {data.items.map((event) => (
                  <TR key={event.id}>
                    <TD>
                      <Link to={`/organizer/events/${event.id}`} className="font-medium hover:underline">
                        {event.title}
                      </Link>
                      <span className="block text-xs text-muted">
                        {event.category?.name ?? 'Uncategorized'}
                      </span>
                    </TD>
                    <TD className="text-sm">{formatDate(event.starts_at)}</TD>
                    <TD className="hidden md:table-cell">{event.guests_count ?? 0}</TD>
                    <TD className="hidden md:table-cell">{event.rsvps_count ?? 0}</TD>
                    <TD>
                      <Badge tone={EVENT_STATUS_TONE[event.status]}>
                        {EVENT_STATUS_LABELS[event.status]}
                      </Badge>
                    </TD>
                    <TD>
                      <div className="flex justify-end gap-1">
                        {event.status === 'draft' && (
                          <Button
                            size="sm"
                            variant="secondary"
                            loading={publishMutation.isPending}
                            onClick={() => publishMutation.mutate(event.id)}
                            icon={<Send size={14} aria-hidden="true" />}
                          >
                            Publish
                          </Button>
                        )}
                        <Link
                          to={`/organizer/events/${event.id}/edit`}
                          aria-label={`Edit ${event.title}`}
                          className="rounded-[var(--radius-sm)] p-1.5 text-muted hover:bg-surface hover:text-ink"
                        >
                          <Pencil size={15} aria-hidden="true" />
                        </Link>
                        <button
                          type="button"
                          onClick={() => duplicateMutation.mutate(event.id)}
                          aria-label={`Duplicate ${event.title}`}
                          className="rounded-[var(--radius-sm)] p-1.5 text-muted hover:bg-surface hover:text-ink"
                        >
                          <Copy size={15} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setPendingDelete(event)}
                          aria-label="Delete"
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

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Delete this event?"
        message={`"${pendingDelete?.title ?? ''}", its guests, RSVPs and tickets will be removed.`}
        confirmLabel="Delete"
        typedConfirmation="Delete"
        loading={deleteMutation.isPending}
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => pendingDelete && deleteMutation.mutate(pendingDelete.id)}
      />
    </>
  );
}

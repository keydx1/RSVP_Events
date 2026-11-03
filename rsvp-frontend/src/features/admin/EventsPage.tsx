import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Ban } from 'lucide-react';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Select } from '@/components/ui/Select';
import { SearchInput } from '@/components/ui/SearchInput';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyState, ErrorState, TableSkeleton } from '@/components/ui/States';
import { Pagination } from '@/components/ui/Pagination';
import { Table, TBody, TD, TH, THead, TR } from '@/components/ui/Table';
import { cancelAdminEvent, listAdminEvents } from '@/api/admin';
import { toApiError } from '@/api/client';
import { useDebounce } from '@/hooks/useDebounce';
import { usePagination } from '@/hooks/usePagination';
import { QUERY_KEYS } from '@/lib/constants';
import { formatDate } from '@/lib/formatters';
import { toast } from '@/stores/toastStore';
import { EVENT_STATUSES, EVENT_STATUS_LABELS, EVENT_STATUS_TONE, type EventStatus } from '@/types/enums';
import type { Event } from '@/types/models';

export function AdminEventsPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<'' | EventStatus>('');
  const { page, setPage, perPage } = usePagination();
  const [pendingCancel, setPendingCancel] = useState<Event | null>(null);

  const debouncedSearch = useDebounce(search);
  const params = { page, per_page: perPage, search: debouncedSearch || undefined, status: status || undefined };

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: QUERY_KEYS.adminEvents(params),
    queryFn: () => listAdminEvents(params),
  });

  const cancelMutation = useMutation({
    mutationFn: (id: number) => cancelAdminEvent(id),
    onSuccess: (event) => {
      toast.success(`"${event.title}" was cancelled.`);
      setPendingCancel(null);
      void queryClient.invalidateQueries({ queryKey: ['admin', 'events'] });
    },
    onError: (error) => toast.error(toApiError(error).message),
  });

  return (
    <>
      <PageHeader
        title="Event oversight"
        description="Every event across all organizers. Admins can cancel an event."
      />

      <Card className="p-4">
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <SearchInput value={search} onChange={setSearch} placeholder="Search events…" />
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
          <EmptyState title="No events match those filters" />
        ) : (
          <>
            <Table>
              <THead>
                <TH>Event</TH>
                <TH>Organizer</TH>
                <TH>Starts</TH>
                <TH>RSVPs</TH>
                <TH>Status</TH>
                <TH className="text-right">Actions</TH>
              </THead>
              <TBody>
                {data.items.map((event) => (
                  <TR key={event.id}>
                    <TD>
                      <span className="block font-medium">{event.title}</span>
                      <span className="block text-xs text-muted">
                        {event.category?.name ?? 'Uncategorized'} ·{' '}
                        {event.venue_name ?? 'Venue not set'}
                      </span>
                    </TD>
                    <TD className="text-sm">{event.organizer?.name ?? '—'}</TD>
                    <TD className="text-sm">{formatDate(event.starts_at)}</TD>
                    <TD>{event.rsvps_count ?? 0}</TD>
                    <TD>
                      <Badge tone={EVENT_STATUS_TONE[event.status]}>
                        {EVENT_STATUS_LABELS[event.status]}
                      </Badge>
                    </TD>
                    <TD>
                      <div className="flex justify-end">
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={event.status === 'cancelled'}
                          onClick={() => setPendingCancel(event)}
                          icon={<Ban size={14} aria-hidden="true" />}
                        >
                          Cancel
                        </Button>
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
        open={Boolean(pendingCancel)}
        title="Cancel this event?"
        message={`Guests of "${pendingCancel?.title ?? ''}" will no longer be able to RSVP.`}
        confirmLabel="Cancel event"
        loading={cancelMutation.isPending}
        onCancel={() => setPendingCancel(null)}
        onConfirm={() => pendingCancel && cancelMutation.mutate(pendingCancel.id)}
      />
    </>
  );
}

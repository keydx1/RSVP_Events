import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BellRing } from 'lucide-react';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Select } from '@/components/ui/Select';
import { SearchInput } from '@/components/ui/SearchInput';
import { EmptyState, ErrorState, TableSkeleton } from '@/components/ui/States';
import { Pagination } from '@/components/ui/Pagination';
import { Table, TBody, TD, TH, THead, TR } from '@/components/ui/Table';
import { listRsvps, remindRsvps, updateRsvp } from '@/api/organizer';
import { toApiError } from '@/api/client';
import { useDebounce } from '@/hooks/useDebounce';
import { usePagination } from '@/hooks/usePagination';
import { QUERY_KEYS } from '@/lib/constants';
import { formatDateTime } from '@/lib/formatters';
import { toast } from '@/stores/toastStore';
import { RSVP_STATUSES, RSVP_STATUS_LABELS, RSVP_STATUS_TONE, type RsvpStatus } from '@/types/enums';

export function RsvpTrackingPage() {
  const { id } = useParams<{ id: string }>();
  const eventId = id ?? '';
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<'' | RsvpStatus>('');
  const { page, setPage, perPage } = usePagination(25);

  const debouncedSearch = useDebounce(search);
  const params = { page, per_page: perPage, search: debouncedSearch || undefined, status: status || undefined };

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: QUERY_KEYS.organizerRsvps(eventId, params),
    queryFn: () => listRsvps(eventId, params),
    enabled: Boolean(eventId),
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['organizer', 'event', eventId] });

  const updateMutation = useMutation({
    mutationFn: ({ rsvpId, next }: { rsvpId: number; next: RsvpStatus }) =>
      updateRsvp(eventId, rsvpId, { status: next }),
    onSuccess: () => {
      toast.success('RSVP updated.');
      void invalidate();
    },
    onError: (error) => toast.error(toApiError(error).message),
  });

  const remindMutation = useMutation({
    mutationFn: () => remindRsvps(eventId),
    onSuccess: (result) => toast.success(`Reminder queued for ${result.reminded} guest(s).`),
    onError: (error) => toast.error(toApiError(error).message),
  });

  return (
    <>
      <PageHeader
        title="RSVP tracking"
        description="Responses per guest, with the ability to correct a status."
        breadcrumb={<Link to={`/organizer/events/${eventId}`}>← Back to event</Link>}
        actions={
          <Button
            variant="secondary"
            loading={remindMutation.isPending}
            onClick={() => remindMutation.mutate()}
            icon={<BellRing size={15} aria-hidden="true" />}
          >
            Remind non-responders
          </Button>
        }
      />

      <Card className="p-4">
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <SearchInput value={search} onChange={setSearch} placeholder="Search guest…" />
          <Select
            value={status}
            onChange={(event) => {
              setStatus(event.target.value as '' | RsvpStatus);
              setPage(1);
            }}
            aria-label="Filter by status"
            className="sm:max-w-[12rem]"
          >
            <option value="">Any status</option>
            {RSVP_STATUSES.map((value) => (
              <option key={value} value={value}>
                {RSVP_STATUS_LABELS[value]}
              </option>
            ))}
          </Select>
        </div>

        {isLoading ? (
          <TableSkeleton columns={5} />
        ) : isError ? (
          <ErrorState onRetry={() => void refetch()} />
        ) : !data?.items.length ? (
          <EmptyState title="No RSVPs yet" description="Responses will appear here as guests reply." />
        ) : (
          <>
            <Table>
              <THead>
                <TH>Guest</TH>
                <TH>Seats</TH>
                <TH>Dietary</TH>
                <TH>Responded</TH>
                <TH>Status</TH>
              </THead>
              <TBody>
                {data.items.map((rsvp) => (
                  <TR key={rsvp.id}>
                    <TD>
                      <span className="block font-medium">{rsvp.guest?.name ?? `Guest #${rsvp.guest_id}`}</span>
                      <span className="block text-xs text-muted">{rsvp.guest?.email ?? '—'}</span>
                      {rsvp.message && <span className="rsvp-hint block">“{rsvp.message}”</span>}
                    </TD>
                    <TD>{rsvp.guest_count}</TD>
                    <TD className="text-xs">{rsvp.dietary_restrictions ?? '—'}</TD>
                    <TD className="text-xs text-muted">{formatDateTime(rsvp.responded_at)}</TD>
                    <TD>
                      <div className="flex items-center gap-2">
                        <Badge tone={RSVP_STATUS_TONE[rsvp.status]}>
                          {RSVP_STATUS_LABELS[rsvp.status]}
                        </Badge>
                        <Select
                          value={rsvp.status}
                          aria-label={`Change status for ${rsvp.guest?.name ?? 'guest'}`}
                          className="max-w-[9rem] py-1 text-xs"
                          disabled={updateMutation.isPending}
                          onChange={(event) =>
                            updateMutation.mutate({
                              rsvpId: rsvp.id,
                              next: event.target.value as RsvpStatus,
                            })
                          }
                        >
                          {RSVP_STATUSES.map((value) => (
                            <option key={value} value={value}>
                              {RSVP_STATUS_LABELS[value]}
                            </option>
                          ))}
                        </Select>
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
    </>
  );
}

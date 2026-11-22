import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BellRing, MailQuestion, RefreshCw, UserCheck, UserX, Users } from 'lucide-react';
import { BackLink } from '@/components/ui/BackLink';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card, CardHeader, StatCard } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Select } from '@/components/ui/Select';
import { SearchInput } from '@/components/ui/SearchInput';
import { EmptyState, ErrorState, Skeleton, TableSkeleton } from '@/components/ui/States';
import { Pagination } from '@/components/ui/Pagination';
import { Table, TBody, TD, TH, THead, TR } from '@/components/ui/Table';
import {
  getRsvpSummary,
  listNoResponseGuests,
  listRsvps,
  remindRsvps,
  updateRsvp,
} from '@/api/organizer';
import { toApiError } from '@/api/client';
import { useDebounce } from '@/hooks/useDebounce';
import { usePagination } from '@/hooks/usePagination';
import { QUERY_KEYS } from '@/lib/constants';
import { formatDateTime, formatNumber } from '@/lib/formatters';
import { toast } from '@/stores/toastStore';
import {
  RSVP_ATTENDANCE_LABELS,
  RSVP_STATUSES,
  RSVP_STATUS_LABELS,
  RSVP_STATUS_TONE,
  type RsvpStatus,
} from '@/types/enums';

/** The dashboard refreshes itself so organizer and guest never drift apart. */
const LIVE_REFRESH_MS = 15_000;

type Tab = 'all' | 'confirmed' | 'declined' | 'no_response';

const TABS: Array<{ value: Tab; label: string }> = [
  { value: 'all', label: 'All responses' },
  { value: 'confirmed', label: 'Attending' },
  { value: 'declined', label: 'Not attending' },
  { value: 'no_response', label: 'No response' },
];

export function RsvpTrackingPage() {
  const { id } = useParams<{ id: string }>();
  const eventId = id ?? '';
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [tab, setTab] = useState<Tab>('all');
  const { page, setPage, perPage } = usePagination(25);

  const debouncedSearch = useDebounce(search);
  const params = {
    page,
    per_page: perPage,
    search: debouncedSearch || undefined,
    status: tab === 'confirmed' || tab === 'declined' ? tab : undefined,
  };
  const noResponseParams = {
    page,
    per_page: perPage,
    search: debouncedSearch || undefined,
  };

  const summaryQuery = useQuery({
    queryKey: QUERY_KEYS.organizerRsvpSummary(eventId),
    queryFn: () => getRsvpSummary(eventId),
    enabled: Boolean(eventId),
    refetchInterval: LIVE_REFRESH_MS,
  });

  const listQuery = useQuery({
    queryKey: QUERY_KEYS.organizerRsvps(eventId, params),
    queryFn: () => listRsvps(eventId, params),
    enabled: Boolean(eventId) && tab !== 'no_response',
    refetchInterval: LIVE_REFRESH_MS,
  });

  const noResponseQuery = useQuery({
    queryKey: QUERY_KEYS.organizerRsvpNoResponse(eventId, noResponseParams),
    queryFn: () => listNoResponseGuests(eventId, noResponseParams),
    enabled: Boolean(eventId) && tab === 'no_response',
    refetchInterval: LIVE_REFRESH_MS,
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

  const summary = summaryQuery.data;

  const countFor = (value: Tab): number | undefined => {
    if (!summary) return undefined;
    if (value === 'all') return summary.responding;
    if (value === 'confirmed') return summary.attending;
    if (value === 'declined') return summary.not_attending;
    return summary.no_response;
  };

  return (
    <>
      <PageHeader
        title="RSVP dashboard"
        description="Who is attending, who cannot make it and why — updated automatically as guests respond."
        breadcrumb={<BackLink to={`/organizer/events/${eventId}`} label="Back to event" />}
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

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {summaryQuery.isLoading ? (
          Array.from({ length: 4 }).map((_, index) => <Skeleton key={index} className="h-[6.5rem]" />)
        ) : summaryQuery.isError || !summary ? (
          <Card className="sm:col-span-2 xl:col-span-4">
            <ErrorState onRetry={() => void summaryQuery.refetch()} />
          </Card>
        ) : (
          <>
            <StatCard
              label="Invited guests"
              value={formatNumber(summary.invited)}
              hint={`${formatNumber(summary.responding)} responded · ${summary.response_rate}%`}
              icon={<Users size={18} aria-hidden="true" />}
            />
            <StatCard
              label="Attending"
              value={formatNumber(summary.attending)}
              hint={`${formatNumber(summary.attending_seats)} seat${summary.attending_seats === 1 ? '' : 's'} reserved`}
              tone="success"
              icon={<UserCheck size={18} aria-hidden="true" />}
            />
            <StatCard
              label="Not attending"
              value={formatNumber(summary.not_attending)}
              hint={summary.maybe > 0 ? `${formatNumber(summary.maybe)} replied maybe` : 'Reasons listed below'}
              tone="danger"
              icon={<UserX size={18} aria-hidden="true" />}
            />
            <StatCard
              label="No response"
              value={formatNumber(summary.no_response)}
              hint={
                summary.last_response_at
                  ? `Latest response ${formatDateTime(summary.last_response_at)}`
                  : 'Waiting for the first reply'
              }
              tone="mark"
              icon={<MailQuestion size={18} aria-hidden="true" />}
            />
          </>
        )}
      </div>

      <Card className="mt-4 p-4">
        <CardHeader
          title="Guest attendance"
          description="Search by name, email or guest number, then filter by status."
          actions={
            <span className="flex items-center gap-1 text-xs text-muted">
              <RefreshCw size={13} aria-hidden="true" /> Live · refreshes every 15s
            </span>
          }
        />

        <div className="mb-4 flex flex-wrap items-center gap-2">
          <SearchInput
            value={search}
            onChange={(value) => {
              setSearch(value);
              setPage(1);
            }}
            placeholder="Search guest…"
          />

          <div role="group" aria-label="Filter by attendance status" className="flex flex-wrap gap-1.5">
            {TABS.map((item) => {
              const active = tab === item.value;
              const count = countFor(item.value);

              return (
                <button
                  key={item.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setTab(item.value);
                    setPage(1);
                  }}
                  className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                    active
                      ? 'border-primary-strong bg-primary-tint text-primary-strong'
                      : 'border-line text-muted hover:bg-surface'
                  }`}
                >
                  {item.label}
                  {count !== undefined && (
                    <span className="ml-1.5 font-normal opacity-70">{formatNumber(count)}</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {tab === 'no_response' ? (
          noResponseQuery.isLoading ? (
            <TableSkeleton columns={4} />
          ) : noResponseQuery.isError ? (
            <ErrorState onRetry={() => void noResponseQuery.refetch()} />
          ) : !noResponseQuery.data?.items.length ? (
            <EmptyState
              title="Everyone has responded"
              description="No invited guest is waiting on a reply."
              icon={<UserCheck size={22} aria-hidden="true" />}
            />
          ) : (
            <>
              <Table>
                <THead>
                  <TH>Guest</TH>
                  <TH className="hidden md:table-cell">Invited</TH>
                  <TH>Group</TH>
                  <TH>Status</TH>
                </THead>
                <TBody>
                  {noResponseQuery.data.items.map((guest) => (
                    <TR key={guest.id}>
                      <TD>
                        <span className="block font-medium">{guest.name}</span>
                        <span className="block text-xs text-muted">
                          {guest.guest_number ? `${guest.guest_number} · ` : ''}
                          {guest.email ?? 'no email'}
                        </span>
                      </TD>
                      <TD className="hidden text-xs text-muted md:table-cell">{formatDateTime(guest.invited_at)}</TD>
                      <TD className="text-xs">{guest.group_name ?? '—'}</TD>
                      <TD>
                        <Badge tone="neutral">No response</Badge>
                      </TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
              <div className="mt-4">
                <Pagination meta={noResponseQuery.data.meta} onPageChange={setPage} />
              </div>
            </>
          )
        ) : listQuery.isLoading ? (
          <TableSkeleton columns={6} />
        ) : listQuery.isError ? (
          <ErrorState onRetry={() => void listQuery.refetch()} />
        ) : !listQuery.data?.items.length ? (
          <EmptyState
            title="No responses here yet"
            description="Responses appear the moment a guest submits their RSVP link."
          />
        ) : (
          <>
            <Table>
              <THead>
                <TH>Guest</TH>
                <TH>Response</TH>
                <TH className="hidden md:table-cell">Seats</TH>
                <TH>Reason / note</TH>
                <TH className="hidden md:table-cell">Responded</TH>
                <TH>Change</TH>
              </THead>
              <TBody>
                {listQuery.data.items.map((rsvp) => {
                  const reason = rsvp.decline_reason ?? rsvp.message;

                  return (
                    <TR key={rsvp.id}>
                      <TD>
                        <span className="block font-medium">
                          {rsvp.guest?.name ?? `Guest #${rsvp.guest_id}`}
                        </span>
                        <span className="block text-xs text-muted">
                          {rsvp.guest?.guest_number ? `${rsvp.guest.guest_number} · ` : ''}
                          {rsvp.guest?.email ?? 'no email'}
                        </span>
                      </TD>
                      <TD>
                        <Badge tone={RSVP_STATUS_TONE[rsvp.status]}>
                          {RSVP_ATTENDANCE_LABELS[rsvp.status]}
                        </Badge>
                      </TD>
                      <TD className="hidden md:table-cell">{rsvp.guest_count}</TD>
                      <TD className="max-w-[22rem] text-xs">{reason ?? '—'}</TD>
                      <TD className="hidden text-xs text-muted md:table-cell">{formatDateTime(rsvp.responded_at)}</TD>
                      <TD>
                        <Select
                          value={rsvp.status}
                          aria-label={`Change status for ${rsvp.guest?.name ?? 'guest'}`}
                          compact
                          className="max-w-[9rem]"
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
                      </TD>
                    </TR>
                  );
                })}
              </TBody>
            </Table>
            <div className="mt-4">
              <Pagination meta={listQuery.data.meta} onPageChange={setPage} />
            </div>
          </>
        )}
      </Card>
    </>
  );
}

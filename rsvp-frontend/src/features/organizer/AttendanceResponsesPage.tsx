import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { CalendarCheck, RefreshCw, UserCheck, UserX, Users } from 'lucide-react';
import { BackLink } from '@/components/ui/BackLink';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card, CardHeader, StatCard } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { EmptyState, ErrorState, Skeleton, TableSkeleton } from '@/components/ui/States';
import { Table, TBody, TD, TH, THead, TR } from '@/components/ui/Table';
import { fetchAttendanceResponses } from '@/api/organizer';
import { QUERY_KEYS } from '@/lib/constants';
import { formatDateTime, formatNumber } from '@/lib/formatters';
import { ATTENDANCE_STATUS_LABELS, ATTENDANCE_STATUS_TONE } from '@/types/enums';
import type { AttendanceResponse } from '@/types/models';

/** New confirmations show up almost immediately while the page is open. */
const LIVE_REFRESH_MS = 1_000;

export function AttendanceResponsesPage() {
  const { id } = useParams<{ id: string }>();
  const eventId = id ?? '';

  const query = useQuery({
    queryKey: QUERY_KEYS.organizerAttendance(eventId),
    queryFn: () => fetchAttendanceResponses(eventId),
    enabled: Boolean(eventId),
    refetchInterval: LIVE_REFRESH_MS,
  });

  const summary = query.data?.summary;

  return (
    <>
      <PageHeader
        title="Attendance responses"
        description="Everyone who confirmed through the event's generated links — attending, not attending and why."
        breadcrumb={
          <span className="flex items-center gap-1 text-xs text-muted">
            <RefreshCw size={13} aria-hidden="true" /> Live · refreshes every 1s
          </span>
        }
        actions={<BackLink to={`/organizer/events/${eventId}`} label="Back to event" />}
      />

      <div className="grid gap-3 sm:grid-cols-3">
        {query.isLoading ? (
          Array.from({ length: 3 }).map((_, index) => <Skeleton key={index} className="h-[6.5rem]" />)
        ) : query.isError || !summary ? (
          <Card className="sm:col-span-3">
            <ErrorState onRetry={() => void query.refetch()} />
          </Card>
        ) : (
          <>
            <StatCard
              label="Total responses"
              value={formatNumber(summary.total)}
              hint={
                summary.last_submitted_at
                  ? `Latest ${formatDateTime(summary.last_submitted_at)}`
                  : 'Waiting for the first confirmation'
              }
              icon={<Users size={18} aria-hidden="true" />}
            />
            <StatCard
              label="Total attending"
              value={formatNumber(summary.attending)}
              hint="Confirmed through a generated link"
              tone="success"
              icon={<UserCheck size={18} aria-hidden="true" />}
            />
            <StatCard
              label="Total not attending"
              value={formatNumber(summary.not_attending)}
              hint="Reasons listed below"
              tone="danger"
              icon={<UserX size={18} aria-hidden="true" />}
            />
          </>
        )}
      </div>

      <Card className="mt-4">
        <CardHeader
          title="Attending"
          description="Attendees who confirmed they will be there."
          actions={
            summary ? (
              <Badge tone="success">{formatNumber(summary.attending)}</Badge>
            ) : undefined
          }
        />

        {query.isLoading ? (
          <TableSkeleton columns={4} />
        ) : query.isError ? (
          <ErrorState onRetry={() => void query.refetch()} />
        ) : !query.data?.attending.length ? (
          <EmptyState
            title="No confirmations yet"
            description="Responses appear here the moment someone submits the attendance form on a generated link."
            icon={<CalendarCheck size={22} aria-hidden="true" />}
          />
        ) : (
          <Table>
            <THead>
              <TH>Attendee name</TH>
              <TH>Attendance status</TH>
              <TH>Companions</TH>
              <TH className="hidden md:table-cell">Date and time submitted</TH>
            </THead>
            <TBody>
              {query.data.attending.map((response: AttendanceResponse) => (
                <TR key={response.id}>
                  <TD>
                    <span className="block font-medium">{response.attendee_name}</span>
                    {response.guest?.guest_number && (
                      <span className="block text-xs text-muted">{response.guest.guest_number}</span>
                    )}
                  </TD>
                  <TD>
                    <Badge tone={ATTENDANCE_STATUS_TONE[response.status]}>
                      {ATTENDANCE_STATUS_LABELS[response.status]}
                    </Badge>
                  </TD>
                  <TD>{response.companion_count > 0 ? response.companion_count : '—'}</TD>
                  <TD className="hidden text-xs text-muted md:table-cell">{formatDateTime(response.submitted_at)}</TD>
                </TR>
              ))}
            </TBody>
          </Table>
        )}
      </Card>

      <Card className="mt-4">
        <CardHeader
          title="Not attending"
          description="Attendees who cannot make it, with the reason they gave."
          actions={
            summary ? (
              <Badge tone="danger">{formatNumber(summary.not_attending)}</Badge>
            ) : undefined
          }
        />

        {query.isLoading ? (
          <TableSkeleton columns={4} />
        ) : query.isError ? (
          <ErrorState onRetry={() => void query.refetch()} />
        ) : !query.data?.not_attending.length ? (
          <EmptyState
            title="No declined responses yet"
            description="Anyone who says they cannot attend will be listed here with their reason."
            icon={<UserX size={22} aria-hidden="true" />}
          />
        ) : (
          <Table>
            <THead>
              <TH>Attendee name</TH>
              <TH>Attendance status</TH>
              <TH>Reason for not attending</TH>
              <TH>Date and time submitted</TH>
            </THead>
            <TBody>
              {query.data.not_attending.map((response: AttendanceResponse) => (
                <TR key={response.id}>
                  <TD>
                    <span className="block font-medium">{response.attendee_name}</span>
                    {response.guest?.guest_number && (
                      <span className="block text-xs text-muted">{response.guest.guest_number}</span>
                    )}
                  </TD>
                  <TD>
                    <Badge tone={ATTENDANCE_STATUS_TONE[response.status]}>
                      {ATTENDANCE_STATUS_LABELS[response.status]}
                    </Badge>
                  </TD>
                  <TD className="max-w-[22rem] text-xs">{response.reason ?? '—'}</TD>
                  <TD className="text-xs text-muted">{formatDateTime(response.submitted_at)}</TD>
                </TR>
              ))}
            </TBody>
          </Table>
        )}
      </Card>
    </>
  );
}

import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { BackLink } from '@/components/ui/BackLink';
import { useQuery } from '@tanstack/react-query';
import { Download, Star } from 'lucide-react';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card, CardHeader, StatCard } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Tabs } from '@/components/ui/Tabs';
import { EmptyState, ErrorState, Skeleton, TableSkeleton } from '@/components/ui/States';
import { Pagination } from '@/components/ui/Pagination';
import { Table, TBody, TD, TH, THead, TR } from '@/components/ui/Table';
import { fetchEventReport, listEventFeedback } from '@/api/organizer';
import { usePagination } from '@/hooks/usePagination';
import { QUERY_KEYS } from '@/lib/constants';
import { formatDateTime, formatNumber, formatPercent } from '@/lib/formatters';

type TabId = 'summary' | 'feedback';

function downloadReportCsv(eventId: string) {
  const base = import.meta.env.VITE_API_URL ?? '';
  window.location.assign(`${base}/api/organizer/events/${eventId}/reports/export`);
}

export function EventReportsPage() {
  const { id } = useParams<{ id: string }>();
  const eventId = id ?? '';
  const [tab, setTab] = useState<TabId>('summary');
  const { page, setPage, perPage } = usePagination();

  const reportQuery = useQuery({
    queryKey: QUERY_KEYS.organizerReports(eventId),
    queryFn: () => fetchEventReport(eventId),
    enabled: Boolean(eventId),
  });

  const feedbackQuery = useQuery({
    queryKey: QUERY_KEYS.organizerFeedback(eventId, { page, per_page: perPage }),
    queryFn: () => listEventFeedback(eventId, { page, per_page: perPage }),
    enabled: Boolean(eventId) && tab === 'feedback',
  });

  if (reportQuery.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-56" />
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-24" />
          ))}
        </div>
        <Skeleton className="h-56" />
      </div>
    );
  }

  if (reportQuery.isError || !reportQuery.data) {
    return <ErrorState title="Report unavailable" onRetry={() => void reportQuery.refetch()} />;
  }

  const summary = reportQuery.data.summary;

  return (
    <>
      <PageHeader
        title="Reports & feedback"
        description={reportQuery.data.event.title}
        breadcrumb={<BackLink to={`/organizer/events/${eventId}`} label="Back to event" />}
        actions={
          <Button
            variant="secondary"
            onClick={() => downloadReportCsv(eventId)}
            icon={<Download size={15} aria-hidden="true" />}
          >
            Export CSV
          </Button>
        }
      />

      <Tabs
        items={[
          { id: 'summary', label: 'Summary' },
          { id: 'feedback', label: 'Feedback', count: summary.feedback.responses },
        ]}
        value={tab}
        onChange={setTab}
        className="mb-4"
      />

      {tab === 'summary' && (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Invited" value={formatNumber(summary.guests.invited)} hint={`${summary.guests.invited_sent} notified`} />
            <StatCard
              label="Confirmed seats"
              value={formatNumber(summary.rsvps.expected_attendees)}
              hint={formatPercent(summary.rsvp_rate)}
              tone="success"
            />
            <StatCard
              label="Checked in"
              value={formatNumber(summary.attendance.checked_in)}
              hint={`${summary.attendance.tickets_issued} tickets`}
              tone="info"
            />
            <StatCard
              label="Attendance rate"
              value={formatPercent(summary.attendance_rate)}
              hint={`${summary.attendance.duplicate_scans} duplicate scans`}
              tone="mark"
            />
          </div>

          <div className="mt-5 grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader title="RSVP breakdown" />
              <dl className="grid grid-cols-2 gap-3 text-sm">
                {(
                  [
                    ['Confirmed', summary.rsvps.confirmed],
                    ['Declined', summary.rsvps.declined],
                    ['Maybe', summary.rsvps.maybe],
                    ['Pending', summary.rsvps.pending],
                  ] as const
                ).map(([label, value]) => (
                  <div key={label} className="rounded-[var(--radius-sm)] bg-bg p-3">
                    <dt className="text-xs text-muted">{label}</dt>
                    <dd className="font-display text-xl font-bold">{value}</dd>
                  </div>
                ))}
              </dl>
            </Card>

            <Card>
              <CardHeader title="Feedback" />
              <div className="flex flex-wrap gap-6">
                <p className="flex items-center gap-2 text-sm">
                  <Star size={16} aria-hidden="true" className="text-gold" />
                  Average
                  <strong className="font-display text-xl">{summary.feedback.average_rating || 0}</strong>
                </p>
                <p className="text-sm">
                  Responses
                  <strong className="font-display ml-2 text-xl">{summary.feedback.responses}</strong>
                </p>
                <p className="text-sm">
                  Would recommend
                  <strong className="font-display ml-2 text-xl">{summary.feedback.would_recommend}</strong>
                </p>
              </div>

              {summary.feedback.responses === 0 && (
                <p className="rsvp-hint mt-3">
                  Feedback opens automatically once the event has ended.
                </p>
              )}
            </Card>
          </div>
        </>
      )}

      {tab === 'feedback' && (
        <Card className="p-4">
          {feedbackQuery.isLoading ? (
            <TableSkeleton columns={4} />
          ) : feedbackQuery.isError ? (
            <ErrorState onRetry={() => void feedbackQuery.refetch()} />
          ) : !feedbackQuery.data?.items.length ? (
            <EmptyState
              title="No feedback yet"
              description="Guests can leave feedback after the event ends."
            />
          ) : (
            <>
              <Table>
                <THead>
                  <TH>Guest</TH>
                  <TH>Rating</TH>
                  <TH>Comment</TH>
                  <TH>Recommend</TH>
                  <TH>When</TH>
                </THead>
                <TBody>
                  {feedbackQuery.data.items.map((entry) => (
                    <TR key={entry.id}>
                      <TD className="text-sm">{entry.guest_name ?? 'Anonymous'}</TD>
                      <TD>
                        <span className="flex items-center gap-1">
                          <Star size={14} aria-hidden="true" className="text-gold" />
                          {entry.rating}/5
                        </span>
                      </TD>
                      <TD className="max-w-sm text-sm">{entry.comment ?? '—'}</TD>
                      <TD>
                        {entry.would_recommend === null ? (
                          <span className="text-xs text-muted">—</span>
                        ) : (
                          <Badge tone={entry.would_recommend ? 'success' : 'danger'}>
                            {entry.would_recommend ? 'Yes' : 'No'}
                          </Badge>
                        )}
                      </TD>
                      <TD className="text-xs text-muted">{formatDateTime(entry.submitted_at)}</TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
              <div className="mt-4">
                <Pagination meta={feedbackQuery.data.meta} onPageChange={setPage} />
              </div>
            </>
          )}
        </Card>
      )}
    </>
  );
}

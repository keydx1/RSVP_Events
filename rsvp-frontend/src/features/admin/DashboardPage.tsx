import { useQuery } from '@tanstack/react-query';
import {
  Users,
  CalendarRange,
  ClipboardCheck,
  TicketCheck,
  Megaphone,
  Star,
} from 'lucide-react';
import { PageHeader } from '@/components/ui/PageHeader';
import { LinkButton } from '@/components/ui/Button';
import { Card, CardHeader, StatCard } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { CardLink } from '@/components/ui/CardLink';
import { ErrorState, Skeleton } from '@/components/ui/States';
import { fetchAdminDashboard } from '@/api/admin';
import { QUERY_KEYS } from '@/lib/constants';
import { formatDate, formatNumber } from '@/lib/formatters';
import { EVENT_STATUS_TONE, EVENT_STATUS_LABELS } from '@/types/enums';
//dashboard page
export function AdminDashboardPage() {
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: QUERY_KEYS.adminDashboard,
    queryFn: fetchAdminDashboard,
  });

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-56" />
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-24" />
          ))}
        </div>
        <Skeleton className="h-64" />
      </div>
    );
  }

  if (isError) {
    return <ErrorState message={(error as Error)?.message} onRetry={() => void refetch()} />;
  }

  const totals = data?.overview.totals ?? {};
  const topEvents = data?.overview.top_events ?? [];

  return (
    <>
      <PageHeader
        title="Admin dashboard"
        description="System-wide activity across users, events, RSVPs and attendance."
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Users"
          value={formatNumber(totals.users)}
          hint={`${formatNumber(totals.organizers)} organizers`}
          icon={<Users size={18} aria-hidden="true" />}
        />
        <StatCard
          label="Events"
          value={formatNumber(totals.events)}
          hint={`${formatNumber(totals.published_events)} published`}
          icon={<CalendarRange size={18} aria-hidden="true" />}
          tone="info"
        />
        <StatCard
          label="Confirmed RSVPs"
          value={formatNumber(totals.confirmed_rsvps)}
          hint={`${formatNumber(totals.rsvps)} responses total`}
          icon={<ClipboardCheck size={18} aria-hidden="true" />}
          tone="success"
        />
        <StatCard
          label="Check-ins"
          value={formatNumber(totals.check_ins)}
          hint={`${formatNumber(totals.tickets)} tickets issued`}
          icon={<TicketCheck size={18} aria-hidden="true" />}
          tone="mark"
        />
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader
            title="Most active events"
            description="Ranked by number of RSVP responses."
            actions={
              <CardLink to="/admin/events">All events</CardLink>
            }
          />
          {topEvents.length === 0 ? (
            <p className="rsvp-hint">No events yet.</p>
          ) : (
            <ul className="divide-y divide-[var(--line)]">
              {topEvents.map((event) => (
                <li key={event.id} className="flex items-center justify-between gap-3 py-2.5">
                  <span className="truncate text-sm font-medium">{event.title}</span>
                  <span className="flex shrink-0 items-center gap-2">
                    <Badge tone={EVENT_STATUS_TONE[event.status]}>
                      {EVENT_STATUS_LABELS[event.status]}
                    </Badge>
                    <span className="text-sm text-muted">{event.rsvps_count} RSVPs</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <CardHeader
            title="Latest announcements"
            actions={
              <LinkButton
                to="/admin/announcements"
                variant="secondary"
                size="sm"
                icon={<Megaphone size={14} aria-hidden="true" />}
              >
                Manage
              </LinkButton>
            }
          />
          {!data?.announcements.length ? (
            <p className="rsvp-hint">No announcements yet.</p>
          ) : (
            <ul className="space-y-3">
              {data.announcements.map((announcement) => (
                <li key={announcement.id} className="rounded-[var(--radius-sm)] bg-bg p-3">
                  <p className="flex items-center gap-2 text-sm font-semibold">
                    <Megaphone size={14} aria-hidden="true" className="text-primary-strong" />
                    {announcement.title}
                  </p>
                  <p className="rsvp-hint mt-1 line-clamp-2">{announcement.body}</p>
                  <p className="rsvp-hint mt-1">{formatDate(announcement.published_at)}</p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card className="mt-4">
        <CardHeader title="Feedback health" />
        <div className="flex flex-wrap gap-6">
          <p className="flex items-center gap-2 text-sm">
            <Star size={16} aria-hidden="true" className="text-gold" />
            Average rating{' '}
            <strong className="font-display text-lg">{data?.overview.feedback.average_rating ?? 0}</strong>
          </p>
          <p className="text-sm">
            Responses <strong className="font-display text-lg">{formatNumber(data?.overview.feedback.responses)}</strong>
          </p>
        </div>
      </Card>
    </>
  );
}

import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { CalendarPlus, Plus } from 'lucide-react';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card, CardHeader, StatCard } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { LinkButton } from '@/components/ui/Button';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/States';
import { fetchOrganizerDashboard } from '@/api/organizer';
import { QUERY_KEYS } from '@/lib/constants';
import { formatDate, formatNumber, formatPercent } from '@/lib/formatters';

export function OrganizerDashboardPage() {
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: QUERY_KEYS.organizerDashboard,
    queryFn: fetchOrganizerDashboard,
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

  if (isError || !data) {
    return <ErrorState message={(error as Error)?.message} onRetry={() => void refetch()} />;
  }

  const totals = data.totals;
  const trend = Object.entries(data.rsvp_trend).map(([day, total]) => ({ day, total }));

  return (
    <>
      <PageHeader
        title="Organizer dashboard"
        description="Your events, invitations and attendance at a glance."
        actions={
          <LinkButton to="/organizer/events/new" icon={<Plus size={16} aria-hidden="true" />}>
            New event
          </LinkButton>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Events" value={formatNumber(totals.events)} hint={`${totals.published} published`} />
        <StatCard
          label="Guests invited"
          value={formatNumber(totals.guests)}
          hint={`${formatPercent(data.response_rate)} responded`}
          tone="info"
        />
        <StatCard
          label="Confirmed seats"
          value={formatNumber(totals.confirmed)}
          hint={`${totals.declined} declined · ${totals.pending} pending`}
          tone="success"
        />
        <StatCard
          label="Checked in"
          value={formatNumber(totals.checked_in)}
          hint={`${totals.tickets} tickets issued`}
          tone="mark"
        />
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader
            title="Upcoming published events"
            actions={
              <Link to="/organizer/events" className="rsvp-link text-sm font-semibold">
                All events
              </Link>
            }
          />
          {data.upcoming_events.length === 0 ? (
            <EmptyState
              title="No upcoming events"
              description="Publish an event to start collecting RSVPs."
              icon={<CalendarPlus size={22} aria-hidden="true" />}
              action={<LinkButton to="/organizer/events/new">Create an event</LinkButton>}
            />
          ) : (
            <ul className="divide-y divide-[var(--line)]">
              {data.upcoming_events.map((event) => (
                <li key={event.id} className="flex items-center justify-between gap-3 py-2.5">
                  <span className="min-w-0">
                    <Link
                      to={`/organizer/events/${event.id}`}
                      className="block truncate text-sm font-semibold hover:underline"
                    >
                      {event.title}
                    </Link>
                    <span className="rsvp-hint">
                      {formatDate(event.starts_at)} · {event.venue_name ?? 'Venue not set'}
                    </span>
                  </span>
                  <Badge tone="success">Published</Badge>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <CardHeader title="RSVPs received" description="Responses per day." />
          {trend.length === 0 ? (
            <p className="rsvp-hint">No responses yet.</p>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={trend}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" />
                  <XAxis dataKey="day" tick={{ fontSize: 11 }} stroke="var(--muted)" />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} stroke="var(--muted)" />
                  <Tooltip />
                  <Bar dataKey="total" fill="var(--green)" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>
      </div>
    </>
  );
}

import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  CalendarDays,
  ClipboardList,
  Mail,
  MapPin,
  Pencil,
  ScanLine,
  Users,
  ChartColumn,
  Palette,
  Import,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card, CardHeader, StatCard } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { LinkButton } from '@/components/ui/Button';
import { ErrorState, Skeleton } from '@/components/ui/States';
import { fetchEventReport, getEvent } from '@/api/organizer';
import { QUERY_KEYS } from '@/lib/constants';
import { formatDateTime, formatNumber, formatPercent } from '@/lib/formatters';
import { EVENT_STATUS_LABELS, EVENT_STATUS_TONE } from '@/types/enums';

const QUICK_LINKS = [
  { to: 'guests', label: 'Guests', description: 'Add, edit and export', icon: Users },
  { to: 'guests/import', label: 'Import CSV', description: 'Bulk-add from a file', icon: Import },
  { to: 'invitations', label: 'Invitations', description: 'Send and share links', icon: Mail },
  { to: 'rsvps', label: 'RSVP tracking', description: 'See who answered', icon: ClipboardList },
  {
    to: 'attendance',
    label: 'Attendance responses',
    description: 'Confirmations from the shared link',
    icon: UserCheck,
  },
  { to: 'check-in', label: 'Check-in', description: 'Scan QR tickets', icon: ScanLine },
  { to: 'reports', label: 'Reports', description: 'Attendance and feedback', icon: ChartColumn },
  { to: 'design', label: 'Theme & template', description: 'Brand the invitation', icon: Palette },
  {
    to: 'invitation',
    label: 'Invitation designer',
    description: '10 designs · customise · download',
    icon: Sparkles,
  },
];

export function EventOverviewPage() {
  const { id } = useParams<{ id: string }>();

  const eventQuery = useQuery({
    queryKey: QUERY_KEYS.organizerEvent(id ?? ''),
    queryFn: () => getEvent(id as string),
    enabled: Boolean(id),
  });

  const reportQuery = useQuery({
    queryKey: QUERY_KEYS.organizerReports(id ?? ''),
    queryFn: () => fetchEventReport(id as string),
    enabled: Boolean(id),
  });

  if (eventQuery.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-9 w-72" />
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-24" />
          ))}
        </div>
        <Skeleton className="h-56" />
      </div>
    );
  }

  if (eventQuery.isError || !eventQuery.data) {
    return <ErrorState title="Event not found" onRetry={() => void eventQuery.refetch()} />;
  }

  const event = eventQuery.data;
  const summary = reportQuery.data?.summary;

  return (
    <>
      <PageHeader
        title={event.title}
        description={[event.venue_name, event.venue_address].filter(Boolean).join(' · ') || 'No venue set'}
        actions={
          <>
            <Badge tone={EVENT_STATUS_TONE[event.status]}>{EVENT_STATUS_LABELS[event.status]}</Badge>
            <LinkButton
              to={`/organizer/events/${event.id}/edit`}
              variant="secondary"
              icon={<Pencil size={15} aria-hidden="true" />}
            >
              Edit
            </LinkButton>
          </>
        }
      />

      <Card className="mb-5">
        <div className="grid gap-3 sm:grid-cols-3">
          <p className="flex items-center gap-2 text-sm">
            <CalendarDays size={16} aria-hidden="true" className="text-muted" />
            <span>
              <span className="block text-xs text-muted">Starts</span>
              {formatDateTime(event.starts_at)}
            </span>
          </p>
          <p className="flex items-center gap-2 text-sm">
            <CalendarDays size={16} aria-hidden="true" className="text-muted" />
            <span>
              <span className="block text-xs text-muted">RSVP deadline</span>
              {formatDateTime(event.rsvp_deadline)}
            </span>
          </p>
          <p className="flex items-center gap-2 text-sm">
            <MapPin size={16} aria-hidden="true" className="text-muted" />
            <span>
              <span className="block text-xs text-muted">Capacity</span>
              {event.capacity ? `${event.capacity} seats` : 'Unlimited'}
            </span>
          </p>
        </div>

        {event.description && <p className="mt-4 text-sm text-muted">{event.description}</p>}
      </Card>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Guests invited" value={formatNumber(summary?.guests.invited)} />
        <StatCard label="Invitations sent" value={formatNumber(summary?.guests.invited_sent)} tone="info" />
        <StatCard
          label="Confirmed seats"
          value={formatNumber(summary?.rsvps.expected_attendees)}
          hint={formatPercent(summary?.rsvp_rate)}
          tone="success"
        />
        <StatCard
          label="Checked in"
          value={formatNumber(summary?.attendance.checked_in)}
          hint={formatPercent(summary?.attendance_rate)}
          tone="mark"
        />
      </div>

      <Card className="mt-5">
        <CardHeader title="Manage this event" description="Every organizer tool, one click away." />
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {QUICK_LINKS.map((link) => {
            const Icon = link.icon;
            return (
              <li key={link.to}>
                <Link
                  to={`/organizer/events/${event.id}/${link.to}`}
                  className="flex items-start gap-3 rounded-[var(--radius-sm)] border border-line p-3 hover:border-primary-strong hover:bg-surface"
                >
                  <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-[var(--radius-sm)] bg-primary-tint text-primary-strong">
                    <Icon size={16} aria-hidden="true" />
                  </span>
                  <span>
                    <span className="block text-sm font-semibold">{link.label}</span>
                    <span className="rsvp-hint">{link.description}</span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </Card>
    </>
  );
}

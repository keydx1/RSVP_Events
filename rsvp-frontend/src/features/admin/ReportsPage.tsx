import { useQuery } from '@tanstack/react-query';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card, CardHeader, StatCard } from '@/components/ui/Card';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/States';
import { fetchAdminReports } from '@/api/admin';
import { QUERY_KEYS } from '@/lib/constants';
import { formatNumber, formatPercent } from '@/lib/formatters';
import { RSVP_STATUS_LABELS, type RsvpStatus } from '@/types/enums';

/**
 * Chart palette built from the theme tokens, so the charts restyle themselves
 * with the light/dark toggle instead of freezing a light-mode green.
 */
const CHART_COLORS = [
  'var(--green)',
  'var(--blue)',
  'var(--pink)',
  'var(--gold)',
  'var(--green-deep)',
  'var(--danger)',
];

const AXIS_TICK = { fontSize: 11, fill: 'var(--muted)' } as const;

/** Month buckets arrive as `2026-09` (see ReportService::events_by_month). */
function monthLabel(key: string, style: 'short' | 'long' = 'short'): string {
  const [year, month] = key.split('-').map(Number);
  if (!year || !month) return key;

  const date = new Date(year, month - 1, 1);
  if (Number.isNaN(date.getTime())) return key;

  return date.toLocaleDateString(
    undefined,
    style === 'long' ? { month: 'long', year: 'numeric' } : { month: 'short' },
  );
}

type TooltipItem = {
  name?: string;
  value?: number | string;
  color?: string;
};

/**
 * The default recharts tooltip is an unstyled white box that ignores the theme.
 * This one is built from the same tokens as the cards it floats over.
 */
function ChartTooltip({
  active,
  payload,
  label,
  formatLabel,
  unit,
  shareOf,
  titleFromName,
}: {
  active?: boolean;
  payload?: TooltipItem[];
  label?: string | number;
  formatLabel?: (value: string) => string;
  unit?: string;
  shareOf?: number;
  titleFromName?: boolean;
}) {
  if (!active || !payload?.length) return null;

  const heading = titleFromName
    ? payload[0]?.name
    : typeof label === 'string' && formatLabel
      ? formatLabel(label)
      : label;

  return (
    <div className="rounded-[var(--radius-sm)] border border-line bg-surface px-3 py-2 shadow-[var(--shadow-lg)]">
      {heading !== undefined && heading !== '' && (
        <p className="text-[0.7rem] font-semibold tracking-wide text-muted uppercase">{heading}</p>
      )}
      {payload.map((item, index) => {
        const value = Number(item.value ?? 0);
        return (
          <div key={index} className="mt-1 flex items-baseline gap-2">
            <span
              aria-hidden="true"
              className="h-2 w-2 translate-y-[-1px] rounded-full"
              style={{ backgroundColor: item.color }}
            />
            <span className="font-display text-base font-bold text-ink">{formatNumber(value)}</span>
            {unit && <span className="text-xs text-muted">{unit}</span>}
            {shareOf ? (
              <span className="text-xs text-muted">· {formatPercent((value / shareOf) * 100)}</span>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

export function AdminReportsPage() {
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: QUERY_KEYS.adminReports,
    queryFn: fetchAdminReports,
  });

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-52" />
        <div className="grid gap-4 lg:grid-cols-2">
          <Skeleton className="h-72" />
          <Skeleton className="h-72" />
        </div>
      </div>
    );
  }

  if (isError || !data) {
    return <ErrorState message={(error as Error)?.message} onRetry={() => void refetch()} />;
  }

  const totals = data.totals;

  const rsvpData = Object.entries(data.rsvp_by_status).map(([status, count]) => ({
    name: RSVP_STATUS_LABELS[status as RsvpStatus] ?? status,
    count,
  }));

  // Busiest category first: a horizontal bar chart reads best in descending order.
  const categoryData = Object.entries(data.events_by_category)
    .map(([category, count]) => ({ category, count }))
    .sort((a, b) => b.count - a.count);

  const categoryTotal = categoryData.reduce((sum, entry) => sum + entry.count, 0);

  const monthData = Object.entries(data.events_by_month)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, count]) => ({ month, count }));

  const monthTotal = monthData.reduce((sum, entry) => sum + entry.count, 0);
  const peakMonth = monthData.reduce<(typeof monthData)[number] | null>(
    (peak, entry) => (peak === null || entry.count > peak.count ? entry : peak),
    null,
  );

  const conversion =
    totals.events > 0 ? (totals.confirmed_rsvps / Math.max(1, totals.rsvps)) * 100 : 0;

  return (
    <>
      <PageHeader
        title="Reports & analytics"
        description="How the whole platform is being used."
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Events"
          value={formatNumber(totals.events)}
          hint={`${totals.draft_events} drafts`}
        />
        <StatCard
          label="RSVPs"
          value={formatNumber(totals.rsvps)}
          tone="info"
          hint={`${totals.confirmed_rsvps} confirmed`}
        />
        <StatCard
          label="Tickets"
          value={formatNumber(totals.tickets)}
          tone="success"
          hint={`${totals.check_ins} checked in`}
        />
        <StatCard
          label="Confirm rate"
          value={formatPercent(conversion)}
          tone="mark"
          hint={`${formatNumber(totals.feedback)} feedback responses`}
        />
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader
            title="RSVPs by status"
            description="Where every reply currently stands."
          />
          {rsvpData.length === 0 ? (
            <EmptyState title="No RSVPs yet" description="Replies appear here as guests respond." />
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={rsvpData}
                    dataKey="count"
                    nameKey="name"
                    outerRadius={88}
                    innerRadius={48}
                    paddingAngle={2}
                    stroke="var(--bg-alt)"
                    strokeWidth={2}
                  >
                    {rsvpData.map((entry, index) => (
                      <Cell key={entry.name} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    content={<ChartTooltip titleFromName unit="RSVPs" shareOf={totals.rsvps} />}
                  />
                  <Legend
                    verticalAlign="bottom"
                    height={28}
                    formatter={(value) => <span className="text-xs text-muted">{value}</span>}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        <Card>
          <CardHeader
            title="Events by category"
            description="How the event mix is split."
            actions={
              categoryData.length > 0 ? (
                <span className="rsvp-hint">{categoryData.length} categories</span>
              ) : undefined
            }
          />
          {categoryData.length === 0 ? (
            <EmptyState
              title="No events yet"
              description="Once events exist, their categories are broken down here."
            />
          ) : (
            <div style={{ height: Math.max(208, categoryData.length * 38 + 24) }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={categoryData}
                  layout="vertical"
                  margin={{ top: 0, right: 40, bottom: 0, left: 0 }}
                  barCategoryGap="26%"
                >
                  <CartesianGrid horizontal={false} stroke="var(--line)" strokeDasharray="3 3" />
                  <XAxis
                    type="number"
                    allowDecimals={false}
                    tick={AXIS_TICK}
                    tickLine={false}
                    axisLine={{ stroke: 'var(--line)' }}
                  />
                  <YAxis
                    type="category"
                    dataKey="category"
                    width={124}
                    tick={{ fontSize: 12, fill: 'var(--ink)' }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: 'var(--bg)', opacity: 0.7 }}
                    content={<ChartTooltip unit="events" shareOf={categoryTotal} />}
                  />
                  <Bar dataKey="count" name="Events" radius={[0, 8, 8, 0]} maxBarSize={22}>
                    {categoryData.map((entry, index) => (
                      <Cell
                        key={entry.category}
                        fill={CHART_COLORS[index % CHART_COLORS.length]}
                      />
                    ))}
                    <LabelList
                      dataKey="count"
                      position="right"
                      offset={8}
                      fill="var(--muted)"
                      fontSize={12}
                      fontWeight={600}
                    />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader
            title="Events per month"
            description="Counted by the month each event takes place."
            actions={
              monthData.length > 0 && peakMonth ? (
                <span className="rsvp-hint">
                  {formatNumber(monthTotal)} total · busiest {monthLabel(peakMonth.month, 'long')}
                </span>
              ) : undefined
            }
          />
          {monthData.length === 0 ? (
            <EmptyState
              title="Not enough data yet"
              description="Monthly totals appear once events have dates."
            />
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={monthData} margin={{ top: 8, right: 12, bottom: 0, left: -12 }}>
                  <defs>
                    <linearGradient id="events-per-month" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--green)" stopOpacity={0.32} />
                      <stop offset="100%" stopColor="var(--green)" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid vertical={false} stroke="var(--line)" strokeDasharray="3 3" />
                  <XAxis
                    dataKey="month"
                    tickFormatter={(value: string) => monthLabel(value)}
                    tick={AXIS_TICK}
                    tickLine={false}
                    axisLine={{ stroke: 'var(--line)' }}
                    minTickGap={8}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={AXIS_TICK}
                    tickLine={false}
                    axisLine={false}
                    width={40}
                  />
                  <Tooltip
                    cursor={{ stroke: 'var(--muted)', strokeDasharray: '3 3' }}
                    content={
                      <ChartTooltip
                        unit="events"
                        formatLabel={(value) => monthLabel(value, 'long')}
                      />
                    }
                  />
                  <Area
                    type="monotone"
                    dataKey="count"
                    name="Events"
                    stroke="var(--green)"
                    strokeWidth={2.5}
                    fill="url(#events-per-month)"
                    dot={{ r: 3, strokeWidth: 2, fill: 'var(--bg-alt)', stroke: 'var(--green)' }}
                    activeDot={{ r: 5, strokeWidth: 0, fill: 'var(--green)' }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>
      </div>
    </>
  );
}

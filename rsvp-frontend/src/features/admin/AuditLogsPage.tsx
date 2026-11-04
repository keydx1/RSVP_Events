import { Fragment, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Input } from '@/components/ui/Input';
import { EmptyState, ErrorState, TableSkeleton } from '@/components/ui/States';
import { Pagination } from '@/components/ui/Pagination';
import { Table, TBody, TD, TH, THead, TR } from '@/components/ui/Table';
import { listAuditLogs } from '@/api/admin';
import { useDebounce } from '@/hooks/useDebounce';
import { usePagination } from '@/hooks/usePagination';
import { QUERY_KEYS } from '@/lib/constants';
import { formatDateTime } from '@/lib/formatters';
//users login
export function AdminAuditLogsPage() {
  const [action, setAction] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [expanded, setExpanded] = useState<number | null>(null);
  const { page, setPage, perPage } = usePagination(25);

  const debouncedAction = useDebounce(action);
  const params = {
    page,
    per_page: perPage,
    action: debouncedAction || undefined,
    from: from || undefined,
    to: to || undefined,
  };

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: QUERY_KEYS.adminAuditLogs(params),
    queryFn: () => listAuditLogs(params),
  });

  return (
    <>
      <PageHeader
        title="Audit logs"
        description="Who changed what, with the before/after values."
      />

      <Card className="p-4">
        <div className="mb-4 flex flex-wrap items-end gap-2">
          <div className="w-full sm:max-w-xs">
            <label htmlFor="audit-action" className="rsvp-label">
              Action
            </label>
            <Input
              id="audit-action"
              value={action}
              placeholder="e.g. user.updated"
              onChange={(event) => {
                setAction(event.target.value);
                setPage(1);
              }}
            />
          </div>
          <div>
            <label htmlFor="audit-from" className="rsvp-label">
              From
            </label>
            <Input
              id="audit-from"
              type="date"
              value={from}
              onChange={(event) => {
                setFrom(event.target.value);
                setPage(1);
              }}
            />
          </div>
          <div>
            <label htmlFor="audit-to" className="rsvp-label">
              To
            </label>
            <Input
              id="audit-to"
              type="date"
              value={to}
              onChange={(event) => {
                setTo(event.target.value);
                setPage(1);
              }}
            />
          </div>
        </div>

        {isLoading ? (
          <TableSkeleton columns={5} />
        ) : isError ? (
          <ErrorState onRetry={() => void refetch()} />
        ) : !data?.items.length ? (
          <EmptyState title="No audit entries match those filters" />
        ) : (
          <>
            <Table>
              <THead>
                <TH />
                <TH>Action</TH>
                <TH>Actor</TH>
                <TH>Entity</TH>
                <TH>When</TH>
                <TH>IP</TH>
              </THead>
              <TBody>
                {data.items.map((log) => {
                  const isOpen = expanded === log.id;
                  const hasDiff = Boolean(log.old_values || log.new_values);

                  return (
                    <Fragment key={log.id}>
                      <TR>
                        <TD className="w-8">
                          {hasDiff && (
                            <button
                              type="button"
                              onClick={() => setExpanded(isOpen ? null : log.id)}
                              aria-expanded={isOpen}
                              aria-label={isOpen ? 'Hide changes' : 'Show changes'}
                              className="rounded-[var(--radius-sm)] p-1 text-muted hover:bg-surface hover:text-ink"
                            >
                              {isOpen ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
                            </button>
                          )}
                        </TD>
                        <TD>
                          <Badge tone="info">{log.action}</Badge>
                        </TD>
                        <TD className="text-sm">{log.user_name ?? `#${log.user_id ?? '—'}`}</TD>
                        <TD className="text-xs text-muted">
                          {log.entity_type ? `${log.entity_type.split('\\').pop()} #${log.entity_id}` : '—'}
                        </TD>
                        <TD className="text-xs text-muted">{formatDateTime(log.created_at)}</TD>
                        <TD className="text-xs text-muted">{log.ip_address ?? '—'}</TD>
                      </TR>
                      {isOpen && hasDiff && (
                        <TR>
                          <TD colSpan={6}>
                            <div className="grid gap-3 rounded-[var(--radius-sm)] bg-bg p-3 sm:grid-cols-2">
                              <div>
                                <p className="text-xs font-semibold tracking-wide text-muted uppercase">Before</p>
                                <pre className="mt-1 overflow-x-auto text-xs">
                                  {JSON.stringify(log.old_values ?? {}, null, 2)}
                                </pre>
                              </div>
                              <div>
                                <p className="text-xs font-semibold tracking-wide text-muted uppercase">After</p>
                                <pre className="mt-1 overflow-x-auto text-xs">
                                  {JSON.stringify(log.new_values ?? {}, null, 2)}
                                </pre>
                              </div>
                            </div>
                          </TD>
                        </TR>
                      )}
                    </Fragment>
                  );
                })}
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

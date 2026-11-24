import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, ShieldCheck, Trash2 } from 'lucide-react';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { Badge } from '@/components/ui/Badge';
import { Select } from '@/components/ui/Select';
import { SearchInput } from '@/components/ui/SearchInput';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyState, ErrorState, TableSkeleton } from '@/components/ui/States';
import { Pagination } from '@/components/ui/Pagination';
import { Table, TBody, TD, TH, THead, TR } from '@/components/ui/Table';
import { deleteUser, listUsers, updateUserRole } from '@/api/admin';
import { AdminUserForm } from './UserForm';
import { toApiError } from '@/api/client';
import { useDebounce } from '@/hooks/useDebounce';
import { usePagination } from '@/hooks/usePagination';
import { QUERY_KEYS } from '@/lib/constants';
import { formatDate, initials } from '@/lib/formatters';
import { toast } from '@/stores/toastStore';
import { ROLE_LABELS, ROLE_NAMES, type RoleName } from '@/types/enums';
import type { User } from '@/types/models';

export function AdminUsersPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [role, setRole] = useState<'' | RoleName>('');
  const { page, setPage, perPage } = usePagination();
  const [pendingDelete, setPendingDelete] = useState<User | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  const debouncedSearch = useDebounce(search);
  const params = { page, per_page: perPage, search: debouncedSearch || undefined, role: role || undefined };

  const { data, isLoading, isError, error, refetch, isFetching } = useQuery({
    queryKey: QUERY_KEYS.adminUsers(params),
    queryFn: () => listUsers(params),
  });

  const roleMutation = useMutation({
    mutationFn: ({ id, nextRole }: { id: number; nextRole: RoleName }) => updateUserRole(id, nextRole),
    onSuccess: (user) => {
      toast.success(`${user.name} is now a ${ROLE_LABELS[user.role?.name ?? 'guest']}.`);
      void queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
    },
    onError: (mutationError) => toast.error(toApiError(mutationError).message),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => deleteUser(id),
    onSuccess: () => {
      toast.success('User deleted.');
      setPendingDelete(null);
      void queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
    },
    onError: (mutationError) => toast.error(toApiError(mutationError).message),
  });

  return (
    <>
      <PageHeader
        title="Users"
        description="Every account, its role and its status."
        actions={
          <Button onClick={() => setCreateOpen(true)} icon={<Plus size={16} aria-hidden="true" />}>
            Add user
          </Button>
        }
      />

      <Card className="p-4">
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <SearchInput value={search} onChange={setSearch} placeholder="Search name or email…" />
          <Select
            value={role}
            onChange={(event) => {
              setRole(event.target.value as '' | RoleName);
              setPage(1);
            }}
            aria-label="Filter by role"
            className="sm:max-w-[12rem]"
          >
            <option value="">All roles</option>
            {ROLE_NAMES.map((name) => (
              <option key={name} value={name}>
                {ROLE_LABELS[name]}
              </option>
            ))}
          </Select>
          {isFetching && <span className="text-xs text-muted">Refreshing…</span>}
        </div>

        {isLoading ? (
          <TableSkeleton columns={5} />
        ) : isError ? (
          <ErrorState message={(error as Error)?.message} onRetry={() => void refetch()} />
        ) : !data?.items.length ? (
          <EmptyState
            title="No users found"
            description="Try a different search, or add a new account."
          />
        ) : (
          <>
            <Table>
              <THead>
                <TH>User</TH>
                <TH>Role</TH>
                <TH className="hidden md:table-cell">Status</TH>
                <TH className="hidden md:table-cell">Last login</TH>
                <TH className="text-right">Actions</TH>
              </THead>
              <TBody>
                {data.items.map((user) => (
                  <TR key={user.id}>
                    <TD>
                      <div className="flex items-center gap-2.5">
                        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-surface text-xs font-bold">
                          {initials(user.name)}
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate font-medium">{user.name}</span>
                          <span className="block truncate text-xs text-muted">{user.email}</span>
                        </span>
                      </div>
                    </TD>
                    <TD>
                      <Select
                        value={user.role?.name ?? 'guest'}
                        aria-label={`Role for ${user.name}`}
                        compact
                        className="max-w-[10rem]"
                        disabled={roleMutation.isPending}
                        onChange={(event) =>
                          roleMutation.mutate({
                            id: user.id,
                            nextRole: event.target.value as RoleName,
                          })
                        }
                      >
                        {ROLE_NAMES.map((name) => (
                          <option key={name} value={name}>
                            {ROLE_LABELS[name]}
                          </option>
                        ))}
                      </Select>
                    </TD>
                    <TD className="hidden md:table-cell">
                      {user.status === 'active' ? (
                        <Badge tone="success" icon={<ShieldCheck size={12} aria-hidden="true" />}>
                          Active
                        </Badge>
                      ) : (
                        <Badge tone="danger">Suspended</Badge>
                      )}
                    </TD>
                    <TD className="hidden text-xs text-muted md:table-cell">{formatDate(user.last_login_at)}</TD>
                    <TD>
                      <div className="flex justify-end gap-1">
                        <Link
                          to={`/admin/users/${user.id}/edit`}
                          className="rounded-[var(--radius-sm)] p-1.5 text-muted hover:bg-surface hover:text-ink"
                          aria-label={`Edit ${user.name}`}
                        >
                          <Pencil size={15} aria-hidden="true" />
                        </Link>
                        <button
                          type="button"
                          onClick={() => setPendingDelete(user)}
                          className="rounded-[var(--radius-sm)] p-1.5 text-muted hover:bg-danger-bg hover:text-danger"
                          aria-label={`Delete ${user.name}`}
                        >
                          <Trash2 size={15} aria-hidden="true" />
                        </button>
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
        open={Boolean(pendingDelete)}
        title="Delete this user?"
        message={
          pendingDelete
            ? `${pendingDelete.name} — they will lose access immediately. This cannot be undone.`
            : 'They will lose access immediately. This cannot be undone.'
        }
        confirmLabel="Delete user"
        loading={deleteMutation.isPending}
        // Typing "Delete" is deliberate friction: the row action can be hit by
        // accident, and deleting an account cannot be undone.
        typedConfirmation="Delete"
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => pendingDelete && deleteMutation.mutate(pendingDelete.id)}
      />

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Add user"
        description="The account is created active and can sign in immediately."
        size="md"
      >
        {createOpen && (
          <AdminUserForm
            onSaved={() => {
              setCreateOpen(false);
              void queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
            }}
            onCancel={() => setCreateOpen(false)}
          />
        )}
      </Modal>
    </>
  );
}

import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Save, ShieldCheck } from 'lucide-react';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card, CardHeader } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Checkbox } from '@/components/ui/Checkbox';
import { ErrorState, Skeleton } from '@/components/ui/States';
import { fetchRoleMatrix, updateRolePermissions } from '@/api/admin';
import { toApiError } from '@/api/client';
import { QUERY_KEYS } from '@/lib/constants';
import { toast } from '@/stores/toastStore';
import { ROLE_LABELS, type PermissionName, type PermissionOption } from '@/types/enums';
import type { Role } from '@/types/models';

function groupCatalog(catalog: PermissionOption[]): Array<[string, PermissionOption[]]> {
  const groups = new Map<string, PermissionOption[]>();
  for (const option of catalog) {
    const bucket = groups.get(option.group) ?? [];
    bucket.push(option);
    groups.set(option.group, bucket);
  }
  return Array.from(groups.entries());
}

function RoleCard({
  role,
  catalog,
  selected,
  onToggle,
  onSave,
  saving,
}: {
  role: Role;
  catalog: PermissionOption[];
  selected: PermissionName[];
  onToggle: (permission: PermissionName) => void;
  onSave: () => void;
  saving: boolean;
}) {
  const groups = useMemo(() => groupCatalog(catalog), [catalog]);
  const protectedRole = role.is_protected;

  return (
    <Card>
      <CardHeader
        title={ROLE_LABELS[role.name] ?? role.name}
        description={
          protectedRole
            ? 'Built-in safety net — always holds the full permission catalog.'
            : role.description ?? 'Customisable permission matrix.'
        }
        actions={
          <div className="flex items-center gap-2">
            <Badge tone={protectedRole ? 'info' : 'neutral'}>
              {role.users_count} {role.users_count === 1 ? 'user' : 'users'}
            </Badge>
            {protectedRole ? (
              <Badge tone="success" icon={<ShieldCheck size={12} aria-hidden="true" />}>
                Full access
              </Badge>
            ) : (
              <Button
                size="sm"
                onClick={onSave}
                loading={saving}
                icon={<Save size={15} aria-hidden="true" />}
              >
                Save
              </Button>
            )}
          </div>
        }
      />

      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {groups.map(([group, options]) => (
          <fieldset key={group} className="min-w-0">
            <legend className="mb-2 text-xs font-bold tracking-wide text-muted uppercase">
              {group}
            </legend>
            <div className="space-y-2">
              {options.map((option) => (
                <label
                  key={option.name}
                  className="flex items-start gap-2 text-sm"
                  title={option.name}
                >
                  <Checkbox
                    checked={selected.includes(option.name)}
                    onChange={() => onToggle(option.name)}
                    disabled={protectedRole}
                  />
                  <span className={protectedRole ? 'text-muted' : undefined}>{option.label}</span>
                </label>
              ))}
            </div>
          </fieldset>
        ))}
      </div>

      {!protectedRole && (
        <p className="mt-4 border-t border-line pt-4 text-xs text-muted">
          Changes apply immediately to every user with this role. The administrator role cannot
          be edited.
        </p>
      )}
    </Card>
  );
}

export function AdminRolesPage() {
  const queryClient = useQueryClient();
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: QUERY_KEYS.adminRoleMatrix,
    queryFn: fetchRoleMatrix,
  });

  const [draft, setDraft] = useState<Record<number, PermissionName[]>>({});

  useEffect(() => {
    if (!data) return;
    setDraft(Object.fromEntries(data.roles.map((role) => [role.id, role.permissions])));
  }, [data]);

  const saveMutation = useMutation({
    mutationFn: (roleId: number) => updateRolePermissions(roleId, draft[roleId] ?? []),
    onSuccess: (role) => {
      toast.success(`Permissions saved for ${ROLE_LABELS[role.name] ?? role.name}.`);
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.adminRoleMatrix });
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.adminRoles });
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.me });
    },
    onError: (error) => toast.error(toApiError(error).message),
  });

  function toggle(roleId: number, permission: PermissionName) {
    setDraft((current) => {
      const granted = current[roleId] ?? [];
      return {
        ...current,
        [roleId]: granted.includes(permission)
          ? granted.filter((name) => name !== permission)
          : [...granted, permission],
      };
    });
  }

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-64" />
        <Skeleton className="h-64" />
      </div>
    );
  }

  if (isError || !data) {
    return <ErrorState onRetry={() => void refetch()} />;
  }

  return (
    <>
      <PageHeader
        title="Roles & permissions"
        description="Roles decide which workspace a user enters; permissions decide what they can do inside it. Every check is enforced by the API."
      />

      <div className="space-y-4">
        {data.roles.map((role) => (
          <RoleCard
            key={role.id}
            role={role}
            catalog={data.catalog}
            selected={draft[role.id] ?? role.permissions}
            onToggle={(permission) => toggle(role.id, permission)}
            onSave={() => saveMutation.mutate(role.id)}
            saving={saveMutation.isPending && saveMutation.variables === role.id}
          />
        ))}
      </div>
    </>
  );
}

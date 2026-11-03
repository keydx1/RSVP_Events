import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Save } from 'lucide-react';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Checkbox } from '@/components/ui/Checkbox';
import { ErrorState, Skeleton } from '@/components/ui/States';
import { Tabs } from '@/components/ui/Tabs';
import { listSettings, updateSettings } from '@/api/admin';
import { toApiError } from '@/api/client';
import { QUERY_KEYS } from '@/lib/constants';
import { toast } from '@/stores/toastStore';
import type { SystemSetting } from '@/types/models';

export function AdminSettingsPage() {
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<Record<string, string | boolean>>({});
  const [group, setGroup] = useState<string>('all');

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: QUERY_KEYS.adminSettings(),
    queryFn: () => listSettings(),
  });

  // Seed the draft from the server, keeping booleans as booleans for the UI.
  useEffect(() => {
    if (!data) return;
    const next: Record<string, string | boolean> = {};
    for (const setting of data.items) {
      next[setting.key] = setting.type === 'boolean' ? Boolean(setting.typed_value) : (setting.value ?? '');
    }
    setDraft(next);
  }, [data]);

  const groups = useMemo(() => ['all', ...(data?.groups ?? [])], [data?.groups]);

  const saveMutation = useMutation({
    mutationFn: () =>
      updateSettings(
        Object.entries(draft).map(([key, value]) => ({
          key,
          value: typeof value === 'boolean' ? (value ? '1' : '0') : value,
        })),
      ),
    onSuccess: () => {
      toast.success('Settings saved.');
      void queryClient.invalidateQueries({ queryKey: ['admin', 'settings'] });
    },
    onError: (error) => toast.error(toApiError(error).message),
  });

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-80" />
      </div>
    );
  }

  if (isError || !data) {
    return <ErrorState onRetry={() => void refetch()} />;
  }

  const visible: SystemSetting[] =
    group === 'all' ? data.items : data.items.filter((setting) => setting.group === group);

  return (
    <>
      <PageHeader
        title="System settings"
        description="Platform-wide configuration stored as key/value pairs."
        actions={
          <Button
            onClick={() => saveMutation.mutate()}
            loading={saveMutation.isPending}
            icon={<Save size={16} aria-hidden="true" />}
          >
            Save settings
          </Button>
        }
      />

      <Tabs
        items={groups.map((value) => ({ id: value, label: value === 'all' ? 'All' : value }))}
        value={group}
        onChange={setGroup}
        className="mb-4"
      />

      <Card>
        <CardHeader
          title={group === 'all' ? 'All settings' : `${group} settings`}
          description={`${visible.length} key${visible.length === 1 ? '' : 's'}`}
        />

        <div className="space-y-3">
          {visible.map((setting) => {
            const value = draft[setting.key];
            const label = setting.key;

            return (
              <div
                key={setting.key}
                className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3 last:border-0 last:pb-0"
              >
                <div className="min-w-0">
                  <label htmlFor={`setting-${setting.key}`} className="text-sm font-semibold">
                    {label}
                  </label>
                  <p className="rsvp-hint">
                    {setting.group} · {setting.type}
                  </p>
                </div>

                <div className="w-full sm:w-64">
                  {setting.type === 'boolean' ? (
                    <label className="flex items-center gap-2 text-sm">
                      <Checkbox
                        id={`setting-${setting.key}`}
                        checked={Boolean(value)}
                        onChange={(event) => setDraft({ ...draft, [setting.key]: event.target.checked })}
                      />
                      <span>{Boolean(value) ? 'Enabled' : 'Disabled'}</span>
                    </label>
                  ) : (
                    <Input
                      id={`setting-${setting.key}`}
                      type={setting.type === 'number' ? 'number' : 'text'}
                      value={String(value ?? '')}
                      onChange={(event) => setDraft({ ...draft, [setting.key]: event.target.value })}
                    />
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </Card>
    </>
  );
}

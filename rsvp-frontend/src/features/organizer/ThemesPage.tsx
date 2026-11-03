import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Palette, Plus } from 'lucide-react';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Field } from '@/components/ui/Field';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/States';
import { listOrganizerThemes, saveOrganizerTheme } from '@/api/organizer';
import { toApiError } from '@/api/client';
import { QUERY_KEYS } from '@/lib/constants';
import { toast } from '@/stores/toastStore';

export function OrganizerThemesPage() {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [primary, setPrimary] = useState('#0E7B54');
  const [accent, setAccent] = useState('#6FD6AE');
  const [error, setError] = useState<string | null>(null);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: QUERY_KEYS.organizerThemes,
    queryFn: listOrganizerThemes,
  });

  const createMutation = useMutation({
    mutationFn: () => saveOrganizerTheme({ name, colors: { primary, accent } }),
    onSuccess: () => {
      toast.success('Theme saved to your library.');
      setOpen(false);
      setName('');
      setError(null);
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.organizerThemes });
    },
    onError: (caught) => setError(toApiError(caught).errors.name?.[0] ?? toApiError(caught).message),
  });

  return (
    <>
      <PageHeader
        title="Themes"
        description="Global presets you can use, plus the themes you have saved."
        actions={
          <Button onClick={() => setOpen(true)} icon={<Plus size={16} aria-hidden="true" />}>
            New theme
          </Button>
        }
      />

      {isLoading ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <Skeleton key={index} className="h-32" />
          ))}
        </div>
      ) : isError ? (
        <ErrorState onRetry={() => void refetch()} />
      ) : !data?.length ? (
        <Card>
          <EmptyState
            title="No themes available"
            description="Create your first theme to brand an invitation."
            icon={<Palette size={22} aria-hidden="true" />}
            action={<Button onClick={() => setOpen(true)}>New theme</Button>}
          />
        </Card>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {data.map((theme) => (
            <li key={theme.id}>
              <Card>
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-display font-bold">{theme.name}</h3>
                  <Badge tone={theme.scope === 'global' ? 'info' : 'success'}>
                    {theme.scope === 'global' ? 'Preset' : 'Mine'}
                  </Badge>
                </div>
                <div className="mt-3 flex items-center gap-1.5">
                  {[theme.colors?.primary, theme.colors?.accent, theme.colors?.bg, theme.colors?.ink]
                    .filter(Boolean)
                    .map((color, index) => (
                      <span
                        key={index}
                        aria-hidden="true"
                        className="h-6 w-6 rounded-full border border-line"
                        style={{ background: color as string }}
                      />
                    ))}
                </div>
                <p className="rsvp-hint mt-3">
                  Apply this theme from an event's “Theme &amp; template” screen.
                </p>
              </Card>
            </li>
          ))}
        </ul>
      )}

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="New custom theme"
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => createMutation.mutate()}
              loading={createMutation.isPending}
              disabled={name.trim().length < 2}
            >
              Save theme
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          {error && (
            <div role="alert" className="rounded-[var(--radius-sm)] bg-danger-bg p-3 text-sm text-danger">
              {error}
            </div>
          )}

          <Field label="Theme name" required>
            {(ids) => <Input {...ids} value={name} onChange={(event) => setName(event.target.value)} />}
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Primary">
              {(ids) => (
                <input
                  {...ids}
                  type="color"
                  value={primary}
                  onChange={(event) => setPrimary(event.target.value)}
                  className="rsvp-input h-11 p-1"
                />
              )}
            </Field>
            <Field label="Accent">
              {(ids) => (
                <input
                  {...ids}
                  type="color"
                  value={accent}
                  onChange={(event) => setAccent(event.target.value)}
                  className="rsvp-input h-11 p-1"
                />
              )}
            </Field>
          </div>
        </div>
      </Modal>
    </>
  );
}

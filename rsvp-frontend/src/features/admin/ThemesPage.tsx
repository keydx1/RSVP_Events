import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Field } from '@/components/ui/Field';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyState, ErrorState, TableSkeleton } from '@/components/ui/States';
import { Table, TBody, TD, TH, THead, TR } from '@/components/ui/Table';
import { createTheme, deleteTheme, listThemes, updateTheme } from '@/api/admin';
import { toApiError } from '@/api/client';
import { QUERY_KEYS } from '@/lib/constants';
import { toast } from '@/stores/toastStore';
import type { Theme } from '@/types/models';

interface ThemeForm {
  name: string;
  primary: string;
  accent: string;
  bg: string;
  ink: string;
}

const EMPTY: ThemeForm = {
  name: '',
  primary: '#0E7B54',
  accent: '#6FD6AE',
  bg: '#F6F5EF',
  ink: '#191E1A',
};

export function AdminThemesPage() {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Theme | null>(null);
  const [form, setForm] = useState<ThemeForm>(EMPTY);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Theme | null>(null);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: QUERY_KEYS.adminThemes(),
    queryFn: () => listThemes({ per_page: 100 }),
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['admin', 'themes'] });

  const saveMutation = useMutation({
    mutationFn: () => {
      const payload = {
        name: form.name,
        colors: { primary: form.primary, accent: form.accent, bg: form.bg, ink: form.ink },
      };
      return editing ? updateTheme(editing.id, payload) : createTheme(payload);
    },
    onSuccess: () => {
      toast.success(editing ? 'Theme updated.' : 'Theme created.');
      close();
      void invalidate();
    },
    onError: (error) => setFieldError(toApiError(error).errors.name?.[0] ?? toApiError(error).message),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => deleteTheme(id),
    onSuccess: () => {
      toast.success('Theme deleted.');
      setPendingDelete(null);
      void invalidate();
    },
    onError: (error) => toast.error(toApiError(error).message),
  });

  function openCreate() {
    setForm(EMPTY);
    setEditing(null);
    setFieldError(null);
    setOpen(true);
  }

  function openEdit(theme: Theme) {
    setForm({
      name: theme.name,
      primary: theme.colors?.primary ?? '#0E7B54',
      accent: theme.colors?.accent ?? '#6FD6AE',
      bg: theme.colors?.bg ?? '#F6F5EF',
      ink: theme.colors?.ink ?? '#191E1A',
    });
    setEditing(theme);
    setFieldError(null);
    setOpen(true);
  }

  function close() {
    setOpen(false);
    setEditing(null);
    setFieldError(null);
  }

  return (
    <>
      <PageHeader
        title="Global themes"
        description="Preset colour schemes organizers can apply to their invitations."
        actions={
          <Button onClick={openCreate} icon={<Plus size={16} aria-hidden="true" />}>
            New theme
          </Button>
        }
      />

      <Card className="p-4">
        {isLoading ? (
          <TableSkeleton columns={4} />
        ) : isError ? (
          <ErrorState onRetry={() => void refetch()} />
        ) : !data?.items.length ? (
          <EmptyState title="No themes yet" action={<Button onClick={openCreate}>New theme</Button>} />
        ) : (
          <Table>
            <THead>
              <TH>Theme</TH>
              <TH>Palette</TH>
              <TH>Scope</TH>
              <TH>Templates</TH>
              <TH className="text-right">Actions</TH>
            </THead>
            <TBody>
              {data.items.map((theme) => (
                <TR key={theme.id}>
                  <TD className="font-medium">{theme.name}</TD>
                  <TD>
                    <span className="flex items-center gap-1.5">
                      {[theme.colors?.primary, theme.colors?.accent, theme.colors?.bg, theme.colors?.ink]
                        .filter(Boolean)
                        .map((color, index) => (
                          <span
                            key={index}
                            aria-hidden="true"
                            className="h-5 w-5 rounded-full border border-line"
                            style={{ background: color as string }}
                          />
                        ))}
                    </span>
                  </TD>
                  <TD>
                    <Badge tone={theme.scope === 'global' ? 'info' : 'neutral'}>
                      {theme.scope === 'global' ? 'Global' : 'Organizer'}
                    </Badge>
                  </TD>
                  <TD>{theme.templates_count ?? 0}</TD>
                  <TD>
                    <div className="flex justify-end gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(theme)}
                        aria-label={`Edit ${theme.name}`}
                        className="rounded-[var(--radius-sm)] p-1.5 text-muted hover:bg-surface hover:text-ink"
                      >
                        <Pencil size={15} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingDelete(theme)}
                        aria-label={`Delete ${theme.name}`}
                        className="rounded-[var(--radius-sm)] p-1.5 text-muted hover:bg-danger-bg hover:text-danger"
                      >
                        <Trash2 size={15} aria-hidden="true" />
                      </button>
                    </div>
                  </TD>
                </TR>
              ))}
            </TBody>
          </Table>
        )}
      </Card>

      <Modal
        open={open}
        onClose={close}
        title={editing ? 'Edit theme' : 'New theme'}
        footer={
          <>
            <Button variant="secondary" onClick={close}>
              Cancel
            </Button>
            <Button onClick={() => saveMutation.mutate()} loading={saveMutation.isPending}>
              {editing ? 'Save changes' : 'Create theme'}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label="Name" error={fieldError} required>
            {(ids) => (
              <Input {...ids} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
            )}
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            {(
              [
                ['primary', 'Primary'],
                ['accent', 'Accent'],
                ['bg', 'Background'],
                ['ink', 'Text'],
              ] as const
            ).map(([key, label]) => (
              <Field key={key} label={label}>
                {(ids) => (
                  <input
                    {...ids}
                    type="color"
                    value={form[key]}
                    onChange={(event) => setForm({ ...form, [key]: event.target.value })}
                    className="rsvp-input h-11 p-1"
                  />
                )}
              </Field>
            ))}
          </div>

          <div className="rounded-[var(--radius-sm)] border border-line p-4" style={{ background: form.bg, color: form.ink }}>
            <p className="text-xs tracking-widest uppercase">Preview</p>
            <p className="font-display text-lg font-bold">You are invited</p>
            <span
              className="mt-2 inline-block rounded-[var(--radius-sm)] px-3 py-1.5 text-sm font-semibold"
              style={{ background: form.primary, color: '#fff' }}
            >
              RSVP now
            </span>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Delete this theme?"
        message={`"${pendingDelete?.name ?? ''}" will be removed from the organizer library.`}
        confirmLabel="Delete theme"
        loading={deleteMutation.isPending}
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => pendingDelete && deleteMutation.mutate(pendingDelete.id)}
      />
    </>
  );
}

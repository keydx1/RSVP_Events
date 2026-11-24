import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { Input } from '@/components/ui/Input';
import { NumberInput } from '@/components/ui/NumberInput';
import { Checkbox } from '@/components/ui/Checkbox';
import { Modal } from '@/components/ui/Modal';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyState, ErrorState, TableSkeleton } from '@/components/ui/States';
import { Table, TBody, TD, TH, THead, TR } from '@/components/ui/Table';
import {
  createCategory,
  deleteCategory,
  listCategories,
  updateCategory,
  type CategoryPayload,
} from '@/api/admin';
import { toApiError } from '@/api/client';
import { QUERY_KEYS } from '@/lib/constants';
import { toast } from '@/stores/toastStore';
import type { EventCategory } from '@/types/models';

const EMPTY: CategoryPayload = { name: '', color: '#0E7B54', sort_order: 0, is_active: true };

export function AdminCategoriesPage() {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<EventCategory | null>(null);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState<CategoryPayload>(EMPTY);
  const [pendingDelete, setPendingDelete] = useState<EventCategory | null>(null);
  const [fieldError, setFieldError] = useState<string | null>(null);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: QUERY_KEYS.adminCategories(),
    queryFn: () => listCategories({ per_page: 100 }),
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['admin', 'categories'] });

  const saveMutation = useMutation({
    mutationFn: () => (editing ? updateCategory(editing.id, form) : createCategory(form)),
    onSuccess: () => {
      toast.success(editing ? 'Category updated.' : 'Category created.');
      close();
      void invalidate();
    },
    onError: (error) => {
      const apiError = toApiError(error);
      setFieldError(apiError.errors.name?.[0] ?? apiError.message);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => deleteCategory(id),
    onSuccess: () => {
      toast.success('Category deleted.');
      setPendingDelete(null);
      void invalidate();
    },
    onError: (error) => toast.error(toApiError(error).message),
  });

  function openCreate() {
    setForm(EMPTY);
    setEditing(null);
    setFieldError(null);
    setCreating(true);
  }

  function openEdit(category: EventCategory) {
    setForm({
      name: category.name,
      color: category.color,
      icon: category.icon,
      sort_order: category.sort_order,
      is_active: category.is_active,
    });
    setEditing(category);
    setFieldError(null);
    setCreating(true);
  }

  function close() {
    setCreating(false);
    setEditing(null);
    setFieldError(null);
  }

  return (
    <>
      <PageHeader
        title="Event categories"
        description="Categories group events and drive reporting."
        actions={
          <Button onClick={openCreate} icon={<Plus size={16} aria-hidden="true" />}>
            New category
          </Button>
        }
      />

      <Card className="p-4">
        {isLoading ? (
          <TableSkeleton columns={4} />
        ) : isError ? (
          <ErrorState onRetry={() => void refetch()} />
        ) : !data?.items.length ? (
          <EmptyState
            title="No categories yet"
            description="Create the first one so events can be grouped."
            action={<Button onClick={openCreate}>New category</Button>}
          />
        ) : (
          <Table>
            <THead>
              <TH>Name</TH>
              <TH>Slug</TH>
              <TH>Events</TH>
              <TH>Active</TH>
              <TH className="text-right">Actions</TH>
            </THead>
            <TBody>
              {data.items.map((category) => (
                <TR key={category.id}>
                  <TD>
                    <span className="flex items-center gap-2">
                      <span
                        aria-hidden="true"
                        className="h-3.5 w-3.5 rounded-full border border-line"
                        style={{ background: category.color }}
                      />
                      <span className="font-medium">{category.name}</span>
                    </span>
                  </TD>
                  <TD className="text-xs text-muted">{category.slug}</TD>
                  <TD>{category.events_count ?? 0}</TD>
                  <TD>
                    <span className={category.is_active ? 'text-primary-strong' : 'text-muted'}>
                      {category.is_active ? 'Active' : 'Hidden'}
                    </span>
                  </TD>
                  <TD>
                    <div className="flex justify-end gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(category)}
                        aria-label={`Edit ${category.name}`}
                        className="rounded-[var(--radius-sm)] p-1.5 text-muted hover:bg-surface hover:text-ink"
                      >
                        <Pencil size={15} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingDelete(category)}
                        aria-label={`Delete ${category.name}`}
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
        open={creating}
        onClose={close}
        title={editing ? 'Edit category' : 'New category'}
        footer={
          <>
            <Button variant="secondary" onClick={close}>
              Cancel
            </Button>
            <Button
              onClick={() => saveMutation.mutate()}
              loading={saveMutation.isPending}
            >
              {editing ? 'Save changes' : 'Create category'}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label="Name" error={fieldError} required>
            {(ids) => (
              <Input
                {...ids}
                value={form.name}
                onChange={(event) => setForm({ ...form, name: event.target.value })}
              />
            )}
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Colour">
              {(ids) => (
                <input
                  {...ids}
                  type="color"
                  value={form.color}
                  onChange={(event) => setForm({ ...form, color: event.target.value })}
                  className="rsvp-input h-11 p-1"
                />
              )}
            </Field>
            <Field label="Sort order">
              {(ids) => (
                <NumberInput
                  {...ids}
                  min={0}
                  value={form.sort_order ?? 0}
                  onValueChange={(value) => setForm({ ...form, sort_order: value })}
                />
              )}
            </Field>
          </div>

          <label className="flex items-center gap-2 text-sm">
            <Checkbox
              checked={form.is_active ?? true}
              onChange={(event) => setForm({ ...form, is_active: event.target.checked })}
            />
            <span>Active (visible when creating events)</span>
          </label>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Delete this category?"
        message={`Events in "${pendingDelete?.name ?? ''}" become uncategorized.`}
        confirmLabel="Delete category"
        loading={deleteMutation.isPending}
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => pendingDelete && deleteMutation.mutate(pendingDelete.id)}
      />
    </>
  );
}

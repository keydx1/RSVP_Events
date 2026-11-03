import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Field } from '@/components/ui/Field';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { Select } from '@/components/ui/Select';
import { Modal } from '@/components/ui/Modal';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyState, ErrorState, TableSkeleton } from '@/components/ui/States';
import { Table, TBody, TD, TH, THead, TR } from '@/components/ui/Table';
import {
  createTemplate,
  deleteTemplate,
  listTemplates,
  listThemes,
  updateTemplate,
} from '@/api/admin';
import { toApiError } from '@/api/client';
import { QUERY_KEYS } from '@/lib/constants';
import { toast } from '@/stores/toastStore';
import type { Template, TemplateBlock } from '@/types/models';

const BLOCK_TYPES = ['hero', 'details', 'rsvp', 'gallery', 'footer'] as const;

const EMPTY_BLOCKS: TemplateBlock[] = [{ type: 'hero', title: 'You are invited', subtitle: '' }];

export function AdminTemplatesPage() {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Template | null>(null);
  const [name, setName] = useState('');
  const [themeId, setThemeId] = useState<string>('');
  const [blocks, setBlocks] = useState<TemplateBlock[]>(EMPTY_BLOCKS);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Template | null>(null);

  const templatesQuery = useQuery({
    queryKey: QUERY_KEYS.adminTemplates(),
    queryFn: () => listTemplates({ per_page: 100 }),
  });

  const themesQuery = useQuery({
    queryKey: QUERY_KEYS.adminThemes(),
    queryFn: () => listThemes({ per_page: 100 }),
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['admin', 'templates'] });

  const saveMutation = useMutation({
    mutationFn: () => {
      const payload = {
        name,
        theme_id: themeId ? Number(themeId) : null,
        blocks,
      };
      return editing ? updateTemplate(editing.id, payload) : createTemplate(payload);
    },
    onSuccess: () => {
      toast.success(editing ? 'Template updated.' : 'Template created.');
      close();
      void invalidate();
    },
    onError: (error) => setFieldError(toApiError(error).errors.name?.[0] ?? toApiError(error).message),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => deleteTemplate(id),
    onSuccess: () => {
      toast.success('Template deleted.');
      setPendingDelete(null);
      void invalidate();
    },
    onError: (error) => toast.error(toApiError(error).message),
  });

  function openCreate() {
    setName('');
    setThemeId('');
    setBlocks(EMPTY_BLOCKS);
    setEditing(null);
    setFieldError(null);
    setOpen(true);
  }

  function openEdit(template: Template) {
    setName(template.name);
    setThemeId(template.theme_id ? String(template.theme_id) : '');
    setBlocks(template.blocks.length ? template.blocks : EMPTY_BLOCKS);
    setEditing(template);
    setFieldError(null);
    setOpen(true);
  }

  function close() {
    setOpen(false);
    setEditing(null);
    setFieldError(null);
  }

  function updateBlock(index: number, patch: Partial<TemplateBlock>) {
    setBlocks((current) => current.map((block, i) => (i === index ? { ...block, ...patch } : block)));
  }

  return (
    <>
      <PageHeader
        title="Global templates"
        description="Invitation layouts built from ordered blocks."
        actions={
          <Button onClick={openCreate} icon={<Plus size={16} aria-hidden="true" />}>
            New template
          </Button>
        }
      />

      <Card className="p-4">
        {templatesQuery.isLoading ? (
          <TableSkeleton columns={4} />
        ) : templatesQuery.isError ? (
          <ErrorState onRetry={() => void templatesQuery.refetch()} />
        ) : !templatesQuery.data?.items.length ? (
          <EmptyState title="No templates yet" action={<Button onClick={openCreate}>New template</Button>} />
        ) : (
          <Table>
            <THead>
              <TH>Template</TH>
              <TH>Theme</TH>
              <TH>Blocks</TH>
              <TH>Scope</TH>
              <TH className="text-right">Actions</TH>
            </THead>
            <TBody>
              {templatesQuery.data.items.map((template) => (
                <TR key={template.id}>
                  <TD className="font-medium">{template.name}</TD>
                  <TD className="text-sm">{template.theme?.name ?? '—'}</TD>
                  <TD className="text-sm">{template.blocks.length} blocks</TD>
                  <TD>
                    <Badge tone={template.scope === 'global' ? 'info' : 'neutral'}>
                      {template.scope === 'global' ? 'Global' : 'Organizer'}
                    </Badge>
                  </TD>
                  <TD>
                    <div className="flex justify-end gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(template)}
                        aria-label={`Edit ${template.name}`}
                        className="rounded-[var(--radius-sm)] p-1.5 text-muted hover:bg-surface hover:text-ink"
                      >
                        <Pencil size={15} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingDelete(template)}
                        aria-label={`Delete ${template.name}`}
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
        size="lg"
        title={editing ? 'Edit template' : 'New template'}
        footer={
          <>
            <Button variant="secondary" onClick={close}>
              Cancel
            </Button>
            <Button onClick={() => saveMutation.mutate()} loading={saveMutation.isPending}>
              {editing ? 'Save changes' : 'Create template'}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Name" error={fieldError} required>
              {(ids) => <Input {...ids} value={name} onChange={(event) => setName(event.target.value)} />}
            </Field>
            <Field label="Theme">
              {(ids) => (
                <Select {...ids} value={themeId} onChange={(event) => setThemeId(event.target.value)}>
                  <option value="">No theme</option>
                  {themesQuery.data?.items.map((theme) => (
                    <option key={theme.id} value={theme.id}>
                      {theme.name}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <h3 className="font-display text-sm font-bold">Blocks</h3>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => setBlocks([...blocks, { type: 'details', title: '', subtitle: '' }])}
                icon={<Plus size={14} aria-hidden="true" />}
              >
                Add block
              </Button>
            </div>

            <ul className="space-y-3">
              {blocks.map((block, index) => (
                <li key={index} className="rounded-[var(--radius-sm)] border border-line p-3">
                  <div className="flex items-center gap-2">
                    <Select
                      value={block.type}
                      aria-label={`Block ${index + 1} type`}
                      onChange={(event) => updateBlock(index, { type: event.target.value })}
                      className="max-w-[10rem]"
                    >
                      {BLOCK_TYPES.map((type) => (
                        <option key={type} value={type}>
                          {type}
                        </option>
                      ))}
                    </Select>
                    <button
                      type="button"
                      onClick={() => setBlocks(blocks.filter((_, i) => i !== index))}
                      aria-label={`Remove block ${index + 1}`}
                      className="ml-auto rounded-[var(--radius-sm)] p-1.5 text-muted hover:bg-danger-bg hover:text-danger"
                    >
                      <Trash2 size={15} aria-hidden="true" />
                    </button>
                  </div>
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    <Input
                      value={block.title ?? ''}
                      placeholder="Title"
                      aria-label={`Block ${index + 1} title`}
                      onChange={(event) => updateBlock(index, { title: event.target.value })}
                    />
                    <Input
                      value={block.subtitle ?? ''}
                      placeholder="Subtitle"
                      aria-label={`Block ${index + 1} subtitle`}
                      onChange={(event) => updateBlock(index, { subtitle: event.target.value })}
                    />
                  </div>
                  <Textarea
                    className="mt-2"
                    rows={2}
                    value={block.body ?? ''}
                    placeholder="Body (optional)"
                    aria-label={`Block ${index + 1} body`}
                    onChange={(event) => updateBlock(index, { body: event.target.value })}
                  />
                </li>
              ))}
            </ul>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Delete this template?"
        message={`"${pendingDelete?.name ?? ''}" will no longer be selectable for new events.`}
        confirmLabel="Delete template"
        loading={deleteMutation.isPending}
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => pendingDelete && deleteMutation.mutate(pendingDelete.id)}
      />
    </>
  );
}

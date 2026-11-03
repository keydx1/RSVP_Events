import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { LayoutTemplate, Plus } from 'lucide-react';
import DOMPurify from 'dompurify';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Field } from '@/components/ui/Field';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Modal } from '@/components/ui/Modal';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/States';
import { listOrganizerTemplates, listOrganizerThemes, saveOrganizerTemplate } from '@/api/organizer';
import { toApiError } from '@/api/client';
import { QUERY_KEYS } from '@/lib/constants';
import { toast } from '@/stores/toastStore';
import type { TemplateBlock } from '@/types/models';

const BLOCK_TYPES = ['hero', 'details', 'rsvp', 'gallery', 'footer'] as const;

export function OrganizerTemplatesPage() {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [themeId, setThemeId] = useState('');
  const [blocks, setBlocks] = useState<TemplateBlock[]>([{ type: 'hero', title: 'You are invited' }]);
  const [error, setError] = useState<string | null>(null);

  const templatesQuery = useQuery({
    queryKey: QUERY_KEYS.organizerTemplates,
    queryFn: listOrganizerTemplates,
  });

  const themesQuery = useQuery({
    queryKey: QUERY_KEYS.organizerThemes,
    queryFn: listOrganizerThemes,
  });

  const createMutation = useMutation({
    mutationFn: () =>
      saveOrganizerTemplate({
        name,
        theme_id: themeId ? Number(themeId) : null,
        blocks,
      }),
    onSuccess: () => {
      toast.success('Template saved to your library.');
      setOpen(false);
      setName('');
      setError(null);
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.organizerTemplates });
    },
    onError: (caught) => setError(toApiError(caught).errors.name?.[0] ?? toApiError(caught).message),
  });

  function updateBlock(index: number, patch: Partial<TemplateBlock>) {
    setBlocks((current) => current.map((block, i) => (i === index ? { ...block, ...patch } : block)));
  }

  return (
    <>
      <PageHeader
        title="Templates"
        description="Reusable invitation layouts built from ordered blocks."
        actions={
          <Button onClick={() => setOpen(true)} icon={<Plus size={16} aria-hidden="true" />}>
            New template
          </Button>
        }
      />

      {templatesQuery.isLoading ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <Skeleton key={index} className="h-40" />
          ))}
        </div>
      ) : templatesQuery.isError ? (
        <ErrorState onRetry={() => void templatesQuery.refetch()} />
      ) : !templatesQuery.data?.length ? (
        <Card>
          <EmptyState
            title="No templates yet"
            description="Build a layout once and reuse it for every event."
            icon={<LayoutTemplate size={22} aria-hidden="true" />}
            action={<Button onClick={() => setOpen(true)}>New template</Button>}
          />
        </Card>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {templatesQuery.data.map((template) => (
            <li key={template.id}>
              <Card>
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-display font-bold">{template.name}</h3>
                  <Badge tone={template.scope === 'global' ? 'info' : 'success'}>
                    {template.scope === 'global' ? 'Preset' : 'Mine'}
                  </Badge>
                </div>
                <p className="rsvp-hint mt-1">{template.theme?.name ?? 'No theme'}</p>

                <div className="mt-3 space-y-1.5">
                  {template.blocks.slice(0, 3).map((block, index) => (
                    <div key={index} className="rounded-[var(--radius-sm)] bg-bg px-2.5 py-1.5">
                      <span className="text-xs tracking-widest text-muted uppercase">{block.type}</span>
                      {block.title && (
                        <p
                          className="text-sm font-medium"
                          dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(block.title) }}
                        />
                      )}
                    </div>
                  ))}
                  {template.blocks.length > 3 && (
                    <p className="rsvp-hint">+{template.blocks.length - 3} more blocks</p>
                  )}
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        size="lg"
        title="New template"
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
              Save template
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

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Template name" required>
              {(ids) => <Input {...ids} value={name} onChange={(event) => setName(event.target.value)} />}
            </Field>
            <Field label="Theme">
              {(ids) => (
                <Select {...ids} value={themeId} onChange={(event) => setThemeId(event.target.value)}>
                  <option value="">No theme</option>
                  {themesQuery.data?.map((theme) => (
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
              <span className="rsvp-label mb-0">Blocks</span>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => setBlocks([...blocks, { type: 'details', title: '' }])}
                icon={<Plus size={14} aria-hidden="true" />}
              >
                Add block
              </Button>
            </div>

            <ul className="space-y-2">
              {blocks.map((block, index) => (
                <li key={index} className="flex flex-wrap gap-2 rounded-[var(--radius-sm)] border border-line p-2">
                  <Select
                    value={block.type}
                    aria-label={`Block ${index + 1} type`}
                    className="max-w-[9rem]"
                    onChange={(event) => updateBlock(index, { type: event.target.value })}
                  >
                    {BLOCK_TYPES.map((type) => (
                      <option key={type} value={type}>
                        {type}
                      </option>
                    ))}
                  </Select>
                  <Input
                    className="min-w-[10rem] flex-1"
                    value={block.title ?? ''}
                    placeholder="Title"
                    aria-label={`Block ${index + 1} title`}
                    onChange={(event) => updateBlock(index, { title: event.target.value })}
                  />
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setBlocks(blocks.filter((_, i) => i !== index))}
                    aria-label={`Remove block ${index + 1}`}
                  >
                    Remove
                  </Button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </Modal>
    </>
  );
}

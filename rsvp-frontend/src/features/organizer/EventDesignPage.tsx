import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Palette, Plus, Trash2 } from 'lucide-react';
import DOMPurify from 'dompurify';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Field } from '@/components/ui/Field';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { Select } from '@/components/ui/Select';
import { ErrorState, Skeleton } from '@/components/ui/States';
import {
  getEvent,
  listOrganizerTemplates,
  listOrganizerThemes,
  saveOrganizerTemplate,
  saveOrganizerTheme,
} from '@/api/organizer';
import { toApiError } from '@/api/client';
import { QUERY_KEYS } from '@/lib/constants';
import { toast } from '@/stores/toastStore';
import type { TemplateBlock } from '@/types/models';

const BLOCK_TYPES = ['hero', 'details', 'rsvp', 'gallery', 'footer'] as const;

export function EventDesignPage() {
  const { id } = useParams<{ id: string }>();
  const eventId = id ?? '';
  const queryClient = useQueryClient();

  const [customName, setCustomName] = useState('');
  const [primary, setPrimary] = useState('#0E7B54');
  const [accent, setAccent] = useState('#6FD6AE');

  const [templateName, setTemplateName] = useState('');
  const [blocks, setBlocks] = useState<TemplateBlock[]>([{ type: 'hero', title: 'You are invited' }]);

  const eventQuery = useQuery({
    queryKey: QUERY_KEYS.organizerEvent(eventId),
    queryFn: () => getEvent(eventId),
    enabled: Boolean(eventId),
  });

  const themesQuery = useQuery({
    queryKey: QUERY_KEYS.organizerThemes,
    queryFn: listOrganizerThemes,
  });

  const templatesQuery = useQuery({
    queryKey: QUERY_KEYS.organizerTemplates,
    queryFn: listOrganizerTemplates,
  });

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ['organizer', 'event', eventId] });
    void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.organizerThemes });
    void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.organizerTemplates });
  };

  const applyThemeMutation = useMutation({
    mutationFn: (themeId: number) => saveOrganizerTheme({ theme_id: themeId, event_id: Number(eventId) }),
    onSuccess: () => {
      toast.success('Theme applied to this event.');
      void invalidate();
    },
    onError: (error) => toast.error(toApiError(error).message),
  });

  const createThemeMutation = useMutation({
    mutationFn: () =>
      saveOrganizerTheme({
        name: customName,
        colors: { primary, accent },
        event_id: Number(eventId),
      }),
    onSuccess: () => {
      toast.success('Custom theme saved and applied.');
      setCustomName('');
      void invalidate();
    },
    onError: (error) => toast.error(toApiError(error).message),
  });

  const applyTemplateMutation = useMutation({
    mutationFn: (templateId: number) =>
      saveOrganizerTemplate({ template_id: templateId, event_id: Number(eventId) }),
    onSuccess: () => {
      toast.success('Template applied to this event.');
      void invalidate();
    },
    onError: (error) => toast.error(toApiError(error).message),
  });

  const createTemplateMutation = useMutation({
    mutationFn: () =>
      saveOrganizerTemplate({
        name: templateName,
        blocks,
        event_id: Number(eventId),
        theme_id: eventQuery.data?.theme_id ?? null,
      }),
    onSuccess: () => {
      toast.success('Template saved and applied.');
      setTemplateName('');
      void invalidate();
    },
    onError: (error) => toast.error(toApiError(error).message),
  });

  if (eventQuery.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-72" />
      </div>
    );
  }

  if (eventQuery.isError || !eventQuery.data) {
    return <ErrorState title="Event not found" onRetry={() => void eventQuery.refetch()} />;
  }

  const event = eventQuery.data;

  function updateBlock(index: number, patch: Partial<TemplateBlock>) {
    setBlocks((current) => current.map((block, i) => (i === index ? { ...block, ...patch } : block)));
  }

  return (
    <>
      <PageHeader
        title="Theme & template"
        description="Pick a preset, fine-tune the colours, or lay out the invitation blocks."
        breadcrumb={<Link to={`/organizer/events/${eventId}`}>← Back to event</Link>}
      />

      <div className="grid gap-4 lg:grid-cols-2">
        {/* O4 — theme selector */}
        <Card>
          <CardHeader
            title="Theme presets (O4)"
            description="Global presets plus your own saved themes."
          />
          {themesQuery.isLoading ? (
            <Skeleton className="h-32" />
          ) : (
            <ul className="grid gap-2 sm:grid-cols-2">
              {themesQuery.data?.map((theme) => {
                const applied = event.theme_id === theme.id;
                return (
                  <li key={theme.id}>
                    <button
                      type="button"
                      onClick={() => applyThemeMutation.mutate(theme.id)}
                      disabled={applyThemeMutation.isPending}
                      className="w-full rounded-[var(--radius-sm)] border border-line p-3 text-left hover:border-primary-strong hover:bg-surface disabled:opacity-60"
                    >
                      <span className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold">{theme.name}</span>
                        {applied ? (
                          <Badge tone="success" icon={<Check size={11} aria-hidden="true" />}>
                            Applied
                          </Badge>
                        ) : (
                          theme.scope === 'organizer' && <Badge tone="neutral">Mine</Badge>
                        )}
                      </span>
                      <span className="mt-2 flex items-center gap-1.5">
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
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        {/* O5 — theme customizer */}
        <Card>
          <CardHeader title="Customise colours (O5)" description="Saved as an organizer-scoped theme." />
          <div className="space-y-4">
            <Field label="Theme name" required>
              {(ids) => (
                <Input
                  {...ids}
                  value={customName}
                  placeholder="My autumn theme"
                  onChange={(inputEvent) => setCustomName(inputEvent.target.value)}
                />
              )}
            </Field>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Primary">
                {(ids) => (
                  <input
                    {...ids}
                    type="color"
                    value={primary}
                    onChange={(inputEvent) => setPrimary(inputEvent.target.value)}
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
                    onChange={(inputEvent) => setAccent(inputEvent.target.value)}
                    className="rsvp-input h-11 p-1"
                  />
                )}
              </Field>
            </div>

            <div className="rounded-[var(--radius-sm)] border border-line p-4" style={{ background: '#F6F5EF' }}>
              <p className="text-xs tracking-widest text-[#5B6159] uppercase">Preview</p>
              <p className="font-display text-lg font-bold text-[#191E1A]">{event.title}</p>
              <span
                className="mt-2 inline-block rounded-[var(--radius-sm)] px-3 py-1.5 text-sm font-semibold text-white"
                style={{ background: primary }}
              >
                RSVP now
              </span>
            </div>

            <Button
              onClick={() => createThemeMutation.mutate()}
              loading={createThemeMutation.isPending}
              disabled={customName.trim().length < 2}
              icon={<Palette size={16} aria-hidden="true" />}
            >
              Save & apply custom theme
            </Button>
          </div>
        </Card>

        {/* O6 — template editor */}
        <Card className="lg:col-span-2">
          <CardHeader
            title="Invitation template (O6)"
            description="Blocks are stored as data and rendered safely — free text is sanitised before display."
          />

          {templatesQuery.data && templatesQuery.data.length > 0 && (
            <div className="mb-4">
              <p className="rsvp-label">Apply an existing template</p>
              <ul className="flex flex-wrap gap-2">
                {templatesQuery.data.map((template) => (
                  <li key={template.id}>
                    <Button
                      size="sm"
                      variant={event.template_id === template.id ? 'primary' : 'secondary'}
                      onClick={() => applyTemplateMutation.mutate(template.id)}
                    >
                      {template.name}
                    </Button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="grid gap-4 lg:grid-cols-2">
            <div>
              <Field label="Template name" required>
                {(ids) => (
                  <Input
                    {...ids}
                    value={templateName}
                    placeholder="Elegant green"
                    onChange={(inputEvent) => setTemplateName(inputEvent.target.value)}
                  />
                )}
              </Field>

              <div className="mt-3">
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

                <ul className="space-y-3">
                  {blocks.map((block, index) => (
                    <li key={index} className="rounded-[var(--radius-sm)] border border-line p-3">
                      <div className="flex items-center gap-2">
                        <Select
                          value={block.type}
                          aria-label={`Block ${index + 1} type`}
                          className="max-w-[9rem]"
                          onChange={(inputEvent) => updateBlock(index, { type: inputEvent.target.value })}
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
                      <Input
                        className="mt-2"
                        value={block.title ?? ''}
                        placeholder="Title"
                        aria-label={`Block ${index + 1} title`}
                        onChange={(inputEvent) => updateBlock(index, { title: inputEvent.target.value })}
                      />
                      <Textarea
                        className="mt-2"
                        rows={2}
                        value={block.body ?? ''}
                        placeholder="Body (optional)"
                        aria-label={`Block ${index + 1} body`}
                        onChange={(inputEvent) => updateBlock(index, { body: inputEvent.target.value })}
                      />
                    </li>
                  ))}
                </ul>

                <Button
                  className="mt-3"
                  onClick={() => createTemplateMutation.mutate()}
                  loading={createTemplateMutation.isPending}
                  disabled={templateName.trim().length < 2}
                >
                  Save & apply template
                </Button>
              </div>
            </div>

            {/* Live, sanitised preview */}
            <div>
              <p className="rsvp-label">Live preview</p>
              <div
                className="rounded-[var(--radius-lg)] border border-line p-5"
                style={{ background: event.theme?.colors?.bg ?? '#F6F5EF' }}
              >
                {blocks.map((block, index) => (
                  <div key={index} className="mb-4 last:mb-0">
                    {block.title && (
                      <h3
                        className="font-display text-lg font-bold"
                        style={{ color: event.theme?.colors?.ink ?? '#191E1A' }}
                        // Free text is sanitised before it reaches the DOM.
                        dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(block.title) }}
                      />
                    )}
                    {block.subtitle && (
                      <p
                        className="text-sm"
                        style={{ color: '#5B6159' }}
                        dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(block.subtitle) }}
                      />
                    )}
                    {block.body && (
                      <p
                        className="mt-1 text-sm"
                        style={{ color: '#5B6159' }}
                        dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(block.body) }}
                      />
                    )}
                    <span className="rsvp-hint mt-1 block text-xs tracking-widest uppercase">
                      {block.type}
                    </span>
                  </div>
                ))}
                {blocks.length === 0 && <p className="rsvp-hint">Add a block to see the preview.</p>}
              </div>
            </div>
          </div>
        </Card>
      </div>
    </>
  );
}

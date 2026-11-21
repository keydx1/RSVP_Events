import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Sparkles, Trash2 } from 'lucide-react';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { Button, LinkButton } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Field } from '@/components/ui/Field';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Modal } from '@/components/ui/Modal';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/States';
import { InvitationCanvas } from '@/features/invitation/InvitationCanvas';
import { designFromTemplate } from '@/features/invitation/designFromTemplate';
import {
  CATALOG_EVENT_TYPES,
  catalogTemplatesFor,
  type CatalogTemplate,
} from '@/features/invitation/catalog';
import { OrientationToggle } from '@/features/invitation/OrientationToggle';
import { PhotoEditor } from '@/features/invitation/PhotoEditor';
import {
  INVITATION_PRESETS,
  SAMPLE_EVENT,
  createBlankDesign,
  createDesignFromPreset,
  findPreset,
} from '@/features/invitation/presets';
import {
  deleteOrganizerTemplate,
  listEvents,
  listOrganizerTemplates,
  listOrganizerThemes,
  saveOrganizerTemplate,
} from '@/api/organizer';
import { toApiError } from '@/api/client';
import { QUERY_KEYS } from '@/lib/constants';
import { formatDateTime } from '@/lib/formatters';
import { toast } from '@/stores/toastStore';
import { CatalogApplyDialog } from './templates/CatalogApplyDialog';
import { TemplatePreviewCard } from './templates/TemplatePreviewCard';
import type { InvitationDesign, Template, TemplateBlock } from '@/types/models';

const BLOCK_TYPES = ['hero', 'details', 'rsvp', 'gallery', 'footer'] as const;

/**
 * Card preview. The canvas is fluid — it fills the card width and keeps its own
 * 3:4 or 16:9 frame, with every size in cqw — so the design reads at exactly the
 * proportions of the full invitation instead of a scaled-down thumbnail.
 */
function PresetPreview({
  design,
  event = SAMPLE_EVENT,
  size = 'card',
}: {
  design: InvitationDesign;
  event?: typeof SAMPLE_EVENT;
  size?: 'card' | 'dialog';
}) {
  const landscape = design.orientation === 'landscape';
  // Gallery cards stay small enough to scan in a grid; the dialog can show a
  // little more detail without turning landscape into a wall-sized preview.
  const width =
    size === 'dialog'
      ? landscape
        ? 'max-w-[560px]'
        : 'max-w-[340px]'
      : landscape
        ? 'max-w-[440px]'
        : 'max-w-[260px] sm:max-w-[280px]';

  return (
    <div aria-hidden="true" className={`mx-auto w-full ${width}`}>
      <InvitationCanvas design={design} event={event} />
    </div>
  );
}

/** The ten original presets that are still available without an event type. */
function ReadyMadeDesigns() {
  const navigate = useNavigate();

  return (
    <>
      <p className="rsvp-hint">
        Ten Canva-style designs come with every event. Open one to edit its text, colours, photo and
        type, then download the finished invite — no event needed to export.
      </p>

      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {INVITATION_PRESETS.map((preset, index) => {
          const presetDesign = createDesignFromPreset(preset.id, SAMPLE_EVENT);

          return (
            <li key={preset.id}>
              <Card compact>
                <PresetPreview design={presetDesign} />

                <div className="mt-2.5 flex items-start justify-between gap-2">
                  <h3 className="font-display font-bold">{preset.name}</h3>
                  <span className="flex shrink-0 items-center gap-1" aria-hidden="true">
                    {[preset.palette.primary, preset.palette.accent, preset.palette.bg].map(
                      (color, colorIndex) => (
                        <span
                          key={colorIndex}
                          className="h-3 w-3 rounded-full border border-line"
                          style={{ background: color }}
                        />
                      ),
                    )}
                  </span>
                </div>

                <p className="rsvp-hint mt-1">{preset.description}</p>

                <Button
                  size="sm"
                  className="mt-2 w-full"
                  onClick={() => navigate(`/organizer/templates/${preset.id}`)}
                  icon={<Sparkles size={14} aria-hidden="true" />}
                  aria-label={`Customize ${preset.name} design`}
                >
                  Customize design
                </Button>
                <p className="rsvp-hint mt-2 text-center">
                  Design {index + 1} of {INVITATION_PRESETS.length}
                </p>
              </Card>
            </li>
          );
        })}
      </ul>
    </>
  );
}

export function OrganizerTemplatesPage() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [catalogTypeId, setCatalogTypeId] = useState('ready-made');
  const [catalogApplyItem, setCatalogApplyItem] = useState<CatalogTemplate | null>(null);
  const [eventId, setEventId] = useState('');
  const [themeId, setThemeId] = useState('');
  const [blocks, setBlocks] = useState<TemplateBlock[]>([{ type: 'hero', title: 'You are invited' }]);
  const [design, setDesign] = useState<InvitationDesign>(() =>
    createDesignFromPreset('garden', SAMPLE_EVENT),
  );

  const [error, setError] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Template | null>(null);

  const themesQuery = useQuery({
    queryKey: QUERY_KEYS.organizerThemes,
    queryFn: listOrganizerThemes,
  });

  const eventsQuery = useQuery({
    queryKey: QUERY_KEYS.organizerEvents({ per_page: 100 }),
    queryFn: () => listEvents({ per_page: 100 }),
    enabled: open,
  });

  const templatesQuery = useQuery({
    queryKey: QUERY_KEYS.organizerTemplates,
    queryFn: listOrganizerTemplates,
  });

  // The API already scopes this list to global presets plus the organizer's
  // own rows; the library section only shows the rows they can edit.
  const myTemplates = (templatesQuery.data ?? []).filter(
    (template) => template.scope !== 'global',
  );
  const catalogType = CATALOG_EVENT_TYPES.find((type) => type.id === catalogTypeId);
  const catalogDesigns = catalogType ? catalogTemplatesFor(catalogType.id) : [];

  const createMutation = useMutation({
    mutationFn: () =>
      saveOrganizerTemplate({
        name,
        ...(eventId ? { event_id: Number(eventId) } : {}),
        theme_id: themeId ? Number(themeId) : null,
        blocks,
        // Saving the whole design keeps the photo, framing and orientation.
        design,
      }),
    onSuccess: () => {
      toast.success('Template saved to your library.');
      setOpen(false);
      setName('');
      setEventId('');
      setThemeId('');
      setBlocks([{ type: 'hero', title: 'You are invited' }]);
      setDesign(createDesignFromPreset('garden', SAMPLE_EVENT));
      setError(null);
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.organizerTemplates });
      if (eventId) {
        void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.organizerEvent(eventId) });
        void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.organizerEvents() });
      }
    },
    onError: (caught) =>
      setError(toApiError(caught).errors.name?.[0] ?? toApiError(caught).message),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => deleteOrganizerTemplate(id),
    onSuccess: () => {
      toast.success('Template deleted.');
      setPendingDelete(null);
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.organizerTemplates });
    },
    onError: (caught) => toast.error(toApiError(caught).message),
  });

  function updateBlock(index: number, patch: Partial<TemplateBlock>) {
    setBlocks((current) => current.map((block, i) => (i === index ? { ...block, ...patch } : block)));
  }

  function patchDesign(next: Partial<InvitationDesign>) {
    setDesign((current) => ({ ...current, ...next }));
  }

  /** Swap the underlying ready-made layout while keeping the organizer's own text/photo. */
  function chooseDesign(id: string) {
    setDesign((current) => {
      if (id === 'custom') {
        const blank = createBlankDesign(SAMPLE_EVENT);
        return {
          ...blank,
          headline: current.headline,
          message: current.message,
          orientation: current.orientation,
          photo: current.photo,
        };
      }
      const preset = findPreset(id);
      return {
        ...current,
        preset: preset.id,
        subtitle: preset.subtitle,
        footer: preset.footer,
        palette: { ...preset.palette },
        font: preset.font,
        align: preset.align,
        ornament: preset.ornament,
      };
    });
  }

  function handleNameChange(value: string) {
    setName(value);
    setDesign((current) =>
      current.headline === SAMPLE_EVENT.title || current.headline === ''
        ? { ...current, headline: value || SAMPLE_EVENT.title }
        : current,
    );
  }

  const previewEvent = { ...SAMPLE_EVENT, title: name.trim() || SAMPLE_EVENT.title };

  return (
    <>
      <PageHeader
        title="Templates"
        description="Your saved invitation designs, plus the ready-made ones. Open any design to add a photo, switch portrait or landscape, and download it as PDF, PNG or HTML."
        actions={
          <Button onClick={() => setOpen(true)} icon={<Plus size={16} aria-hidden="true" />}>
            New template
          </Button>
        }
      />

      {/* ── The organizer's own library ─────────────────────────────── */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-bold">My templates</h2>
            <p className="rsvp-hint mt-0.5">
              Designs you saved. Open one to keep editing it, or delete the ones you no longer need.
            </p>
          </div>
          {myTemplates.length > 0 && (
            <span className="rsvp-hint">{myTemplates.length} saved</span>
          )}
        </div>

        {templatesQuery.isLoading ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }).map((_, index) => (
              <Skeleton key={index} className="h-64" />
            ))}
          </div>
        ) : templatesQuery.isError ? (
          <Card>
            <ErrorState onRetry={() => void templatesQuery.refetch()} />
          </Card>
        ) : myTemplates.length === 0 ? (
          <Card>
            <EmptyState
              title="No saved templates yet"
              description="Create one here, or customize a ready-made design and save it to your library."
              icon={<Sparkles size={22} aria-hidden="true" />}
              action={<Button onClick={() => setOpen(true)}>New template</Button>}
            />
          </Card>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {myTemplates.map((template) => {
              const templatePreview = designFromTemplate(template);

              return (
                <li key={template.id}>
                  <Card compact>
                    <PresetPreview design={templatePreview} />

                    <div className="mt-2.5 flex items-start justify-between gap-2">
                      <h3 className="font-display font-bold">{template.name}</h3>
                      <Badge tone="success">
                        {templatePreview.orientation === 'landscape' ? 'Landscape' : 'Portrait'}
                      </Badge>
                    </div>
                    <p className="rsvp-hint mt-1">
                      {template.theme?.name ?? 'No theme'}
                      {templatePreview.photo ? ' · with photo' : ' · no photo'}
                    </p>

                    <div className="mt-2 flex gap-2">
                      <Button
                        size="sm"
                        className="flex-1"
                        onClick={() => navigate(`/organizer/templates/${template.id}`)}
                        icon={<Sparkles size={14} aria-hidden="true" />}
                        aria-label={`Edit ${template.name}`}
                      >
                        Edit design
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setPendingDelete(template)}
                        aria-label={`Delete ${template.name}`}
                      >
                        <Trash2 size={15} aria-hidden="true" />
                      </Button>
                    </div>
                  </Card>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* ── Catalog designs by event type ───────────────────────────── */}
      <section className="mt-6 space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="font-display text-lg font-bold">Template designs</h2>
            <p className="rsvp-hint mt-0.5">
              Start with the ready-made designs, or choose an event type to preview and edit its
              designs.
            </p>
          </div>
          <Field label="Design set" className="w-full sm:max-w-xs">
            {(ids) => (
              <Select
                {...ids}
                value={catalogTypeId}
                onChange={(event) => setCatalogTypeId(event.target.value)}
              >
                <option value="ready-made">Ready-made designs</option>
                {CATALOG_EVENT_TYPES.map((type) => (
                  <option key={type.id} value={type.id}>
                    {type.name}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        </div>

        {catalogType ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="rsvp-hint">
                {catalogType.description} · {catalogDesigns.length} editable designs
              </p>
              <LinkButton
                to={`/organizer/templates/catalog?type=${catalogType.id}`}
                size="sm"
                variant="ghost"
              >
                Search all designs
              </LinkButton>
            </div>

            <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {catalogDesigns.map((item) => (
                <TemplatePreviewCard key={item.id} item={item} onUse={setCatalogApplyItem} />
              ))}
            </ul>
          </>
        ) : (
          <ReadyMadeDesigns />
        )}
      </section>

      {/* ── Custom template builder ────────────────────────────────── */}
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        size={design.orientation === 'landscape' ? '2xl' : 'xl'}
        title="New template"
        description="Build your own invitation, add a photo, choose portrait or landscape, and preview it before saving."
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
        <div
          className={
            'flex flex-col gap-4'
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
                {(ids) => (
                  <Input
                    {...ids}
                    value={name}
                    onChange={(event) => handleNameChange(event.target.value)}
                  />
                )}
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

            <Field
              label="Event"
              hint="Leave this blank to save the design in your library, or pick an event to apply it immediately."
            >
              {(ids) => (
                <Select {...ids} value={eventId} onChange={(event) => setEventId(event.target.value)}>
                  <option value="">No event — library only</option>
                  {eventsQuery.data?.items.map((event) => (
                    <option key={event.id} value={event.id}>
                      {event.title}
                      {event.starts_at ? ` — ${formatDateTime(event.starts_at)}` : ''}
                    </option>
                  ))}
                </Select>
              )}
            </Field>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Starting design">
                {(ids) => (
                  <Select
                    {...ids}
                    value={design.preset}
                    onChange={(event) => chooseDesign(event.target.value)}
                  >
                    {INVITATION_PRESETS.map((preset) => (
                      <option key={preset.id} value={preset.id}>
                        {preset.name}
                      </option>
                    ))}
                    <option value="custom">Start from scratch</option>
                  </Select>
                )}
              </Field>
              <OrientationToggle
                value={design.orientation ?? 'portrait'}
                onChange={(orientation) => patchDesign({ orientation })}
                hint="Both formats keep your photo and text."
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Headline" required>
                {(ids) => (
                  <Input
                    {...ids}
                    maxLength={160}
                    value={design.headline}
                    onChange={(event) => patchDesign({ headline: event.target.value })}
                  />
                )}
              </Field>
              <Field label="Eyebrow line">
                {(ids) => (
                  <Input
                    {...ids}
                    maxLength={160}
                    value={design.subtitle}
                    onChange={(event) => patchDesign({ subtitle: event.target.value })}
                  />
                )}
              </Field>
            </div>

            <Field label="Message">
              {(ids) => (
                <Input
                  {...ids}
                  maxLength={800}
                  value={design.message}
                  onChange={(event) => patchDesign({ message: event.target.value })}
                />
              )}
            </Field>

            <PhotoEditor
              photo={design.photo ?? null}
              onChange={(photo) => patchDesign({ photo })}
            />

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
                  <li
                    key={index}
                    className="flex flex-wrap gap-2 rounded-[var(--radius-sm)] border border-line p-2"
                  >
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

          {/*
           * Preview before saving. Both orientations put the artwork on top:
           * landscape spans the whole dialog like a laptop screen, portrait
           * stays centred at a phone-ish width.
           */}
          <div className="order-first">
            <p className="rsvp-label">Preview</p>
            <PresetPreview design={design} event={previewEvent} size="dialog" />
            <p className="rsvp-hint mt-2 text-center">
              {design.orientation === 'landscape' ? 'Landscape' : 'Portrait'}
              {design.photo ? ' · with photo' : ' · no photo yet'}
            </p>
          </div>
        </div>
      </Modal>

      <CatalogApplyDialog
        item={catalogApplyItem}
        onClose={() => setCatalogApplyItem(null)}
      />

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Delete this template?"
        message={`"${pendingDelete?.name ?? ''}" will be removed from your library. Events using it fall back to the default invitation.`}
        confirmLabel="Delete template"
        loading={deleteMutation.isPending}
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => pendingDelete && deleteMutation.mutate(pendingDelete.id)}
      />
    </>
  );
}

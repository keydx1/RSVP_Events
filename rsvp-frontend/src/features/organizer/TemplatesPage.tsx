import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowDown,
  ArrowUp,
  Blocks,
  CalendarDays,
  Circle,
  Copy,
  Frame,
  Image as ImageIcon,
  ImagePlus,
  Layers,
  LayoutTemplate,
  ListOrdered,
  Lock,
  MessageSquare,
  Minus,
  Palette,
  Plus,
  Ratio,
  RotateCcw,
  Sparkles,
  Square,
  Sticker,
  Tag,
  Trash2,
  Type,
  Unlock,
  X,
} from 'lucide-react';
import { PageHeader } from '@/components/ui/PageHeader';
import { BackLink } from '@/components/ui/BackLink';
import { Card } from '@/components/ui/Card';
import { Button, LinkButton } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Field } from '@/components/ui/Field';
import { Input } from '@/components/ui/Input';
import { NumberInput } from '@/components/ui/NumberInput';
import { Textarea } from '@/components/ui/Textarea';
import { Select } from '@/components/ui/Select';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/States';
import { InvitationCanvas } from '@/features/invitation/InvitationCanvas';
import { ElementOverlay } from '@/features/invitation/ElementOverlay';
import { BaseTextHandles } from '@/features/invitation/BaseTextHandles';
import type { BaseTextBox } from '@/features/invitation/BaseTextHandles';
import { TypefacePicker } from '@/features/invitation/TypefacePicker';
import { designFromTemplate } from '@/features/invitation/designFromTemplate';
import {
  CATALOG_EVENT_TYPES,
  catalogTemplatesFor,
  findCatalogTemplate,
  type CatalogTemplate,
} from '@/features/invitation/catalog';
import { OrientationToggle } from '@/features/invitation/OrientationToggle';
import { PhotoEditor } from '@/features/invitation/PhotoEditor';
import {
  INVITATION_PRESETS,
  SAMPLE_EVENT,
  SHAPE_PRESETS,
  createBlankDesign,
  createDesignFromPreset,
  findPreset,
} from '@/features/invitation/presets';
import { STICKER_SETS, stickersForSet } from '@/features/invitation/stickers';
import {
  deleteOrganizerTemplate,
  listEvents,
  listOrganizerTemplates,
  listOrganizerThemes,
  saveOrganizerTemplate,
  uploadTemplatePhoto,
} from '@/api/organizer';
import { toApiError } from '@/api/client';
import { QUERY_KEYS } from '@/lib/constants';
import { formatDateTime } from '@/lib/formatters';
import { toast } from '@/stores/toastStore';
import { CatalogApplyDialog } from './templates/CatalogApplyDialog';
import { TemplatePreviewCard } from './templates/TemplatePreviewCard';
import type {
  InvitationDesign,
  InvitationElement,
  InvitationTextField,
  InvitationTextOffset,
  Template,
  TemplateBlock,
} from '@/types/models';

/** The shape row is icon-only, so each preset gets its own glyph. */
const SHAPE_ICONS = {
  rectangle: Square,
  circle: Circle,
  line: Minus,
  frame: Frame,
} as const;

const BLOCK_TYPES = ['hero', 'details', 'rsvp', 'gallery', 'footer'] as const;

const TEXT_FIELD_LABELS: Record<InvitationTextField, string> = {
  subtitle: 'Eyebrow line',
  headline: 'Headline',
  meta: 'Date & venue',
  message: 'Message',
  footer: 'Footer',
  deadline: 'RSVP deadline',
};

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

export function OrganizerTemplatesPage({ mode = 'library' }: { mode?: 'library' | 'builder' }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [builderOpen, setOpen] = useState(mode === 'builder');
  // The builder has its own page at /organizer/templates/new. The library page
  // still shows it as an in-place section, but never as a dialog.
  const open = mode === 'builder' || builderOpen;
  const [name, setName] = useState('');
  const [catalogTypeId, setCatalogTypeId] = useState('ready-made');
  const [catalogApplyItem, setCatalogApplyItem] = useState<CatalogTemplate | null>(null);
  const [eventId, setEventId] = useState('');
  const [themeId, setThemeId] = useState('');
  const [blocks, setBlocks] = useState<TemplateBlock[]>([{ type: 'hero', title: 'You are invited' }]);
  const [design, setDesign] = useState<InvitationDesign>(() =>
    createDesignFromPreset('garden', SAMPLE_EVENT),
  );
  const [selectedElementId, setSelectedElementId] = useState<string | null>(null);
  const [uploadingElement, setUploadingElement] = useState(false);
  const elementFileRef = useRef<HTMLInputElement>(null);
  // The uploaded photo behaves like a picture layer: a visible guide box when
  // idle, and drag/resize handles once it is selected on the preview.
  const previewRef = useRef<HTMLDivElement>(null);
  // The builder is a section of this page, so opening it scrolls it into view.
  const builderRef = useRef<HTMLDivElement>(null);
  const [photoBox, setPhotoBox] = useState<BaseTextBox | null>(null);
  const [previewCanvasWidth, setPreviewCanvasWidth] = useState(0);
  const [selectedPhoto, setSelectedPhoto] = useState(false);
  const [selectedTextField, setSelectedTextField] = useState<InvitationTextField | null>(null);
  const [textBoxes, setTextBoxes] = useState<Partial<Record<InvitationTextField, BaseTextBox>>>(
    {},
  );
  // The chosen catalog design leads with its event type's sticker set; the
  // dropdown still offers all 30 event types from the design set.
  const [stickerSetId, setStickerSetId] = useState('general');
  useEffect(() => {
    const eventType = findCatalogTemplate(design.preset)?.eventType;
    if (eventType) setStickerSetId(eventType);
  }, [design.preset]);

  // Opening the builder lands the organizer on it instead of at the page top.
  useEffect(() => {
    if (open) builderRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [open]);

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
  const elements = design.elements ?? [];
  const selectedElement = elements.find((element) => element.id === selectedElementId) ?? null;

  // Measure the rendered photo and copy blocks so their guides and handles sit
  // exactly on the artwork, the same way picture layers are outlined.
  useLayoutEffect(() => {
    if (!open) {
      setPhotoBox(null);
      setTextBoxes({});
      setPreviewCanvasWidth(0);
      return;
    }

    const canvas = previewRef.current?.querySelector<HTMLElement>('[data-invitation-canvas]');
    if (!canvas) return;

    const measure = () => {
      const canvasRect = canvas.getBoundingClientRect();
      if (!canvasRect.width) return;

      setPreviewCanvasWidth(canvasRect.width);

      const boxes: Partial<Record<InvitationTextField, BaseTextBox>> = {};
      canvas.querySelectorAll<HTMLElement>('[data-text-field]').forEach((node) => {
        const field = node.dataset.textField as InvitationTextField | undefined;
        if (!field) return;

        const rect = node.getBoundingClientRect();
        boxes[field] = {
          left: rect.left - canvasRect.left,
          top: rect.top - canvasRect.top,
          width: rect.width,
          height: rect.height,
        };
      });
      setTextBoxes(boxes);

      const photoNode = canvas.querySelector<HTMLElement>('[data-photo-block]');
      if (!photoNode) {
        setPhotoBox(null);
        return;
      }

      const rect = photoNode.getBoundingClientRect();
      setPhotoBox({
        left: rect.left - canvasRect.left,
        top: rect.top - canvasRect.top,
        width: rect.width,
        height: rect.height,
      });
    };

    measure();

    // jsdom (tests) has no ResizeObserver; measuring once is enough there.
    if (typeof ResizeObserver === 'undefined') return;

    const observer = new ResizeObserver(measure);
    observer.observe(canvas);
    canvas.querySelectorAll('[data-text-field]').forEach((node) => observer.observe(node));
    const photoNode = canvas.querySelector('[data-photo-block]');
    if (photoNode) observer.observe(photoNode);
    void document.fonts?.ready.then(measure).catch(() => {});

    return () => observer.disconnect();
  }, [open, design, selectedPhoto]);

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
      closeBuilder();
      setName('');
      setEventId('');
      setThemeId('');
      setBlocks([{ type: 'hero', title: 'You are invited' }]);
      setDesign(createDesignFromPreset('garden', SAMPLE_EVENT));
      setSelectedElementId(null);
      setSelectedPhoto(false);
      setSelectedTextField(null);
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

  /* ── Elements & layers, mirroring the designer ─────────────────── */

  function elementId(): string {
    return `el-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  }

  function nextLayer(): number {
    return Math.max(0, ...elements.map((element) => element.z ?? 0)) + 1;
  }

  function addElement(element: InvitationElement) {
    setDesign((current) => ({
      ...current,
      elements: [...(current.elements ?? []), element],
    }));
    setSelectedElementId(element.id);
  }

  function changeElement(id: string, changes: Partial<InvitationElement>) {
    setDesign((current) => ({
      ...current,
      elements: (current.elements ?? []).map((element) =>
        element.id === id ? { ...element, ...changes } : element,
      ),
    }));
  }

  function addText() {
    addElement({
      id: elementId(),
      type: 'text',
      x: 20,
      y: 42,
      w: 60,
      h: 12,
      rotation: 0,
      opacity: 1,
      locked: false,
      z: nextLayer(),
      text: 'Your text here',
      font: design.font,
      font_size: 5.5,
      color: design.palette.ink,
      align: design.align,
      weight: 'normal',
      italic: false,
      underline: false,
      letter_spacing: 0,
    });
  }

  function addShape(shape: (typeof SHAPE_PRESETS)[number]) {
    addElement({
      id: elementId(),
      type: 'shape',
      shape,
      x: 32,
      y: 36,
      w: 36,
      h: shape === 'line' ? 2 : 24,
      rotation: 0,
      opacity: 1,
      locked: false,
      z: nextLayer(),
      fill: design.palette.accent,
      radius: shape === 'rectangle' ? 6 : 0,
      border_width: shape === 'frame' ? 0.4 : 0,
    });
  }

  function addSticker(sticker: string) {
    addElement({
      id: elementId(),
      type: 'sticker',
      sticker,
      x: 44,
      y: 20,
      w: 12,
      h: 12,
      rotation: 0,
      opacity: 1,
      locked: false,
      z: nextLayer(),
      color: design.palette.accent,
    });
  }

  async function uploadElementImage(file: File) {
    setUploadingElement(true);

    try {
      const upload = await uploadTemplatePhoto(file);
      addElement({
        id: elementId(),
        type: 'image',
        src: upload.path,
        url: upload.url,
        x: 24,
        y: 28,
        w: 52,
        h: 40,
        rotation: 0,
        opacity: 1,
        locked: false,
        z: nextLayer(),
        radius: 4,
        image_fit: 'cover',
      });
    } catch (caught) {
      setError(toApiError(caught).message);
    } finally {
      setUploadingElement(false);
    }
  }

  function duplicateElement(element: InvitationElement) {
    addElement({
      ...element,
      id: elementId(),
      x: Math.min(120, element.x + 4),
      y: Math.min(120, element.y + 4),
      z: nextLayer(),
      locked: false,
    });
  }

  function deleteElement(id: string) {
    setDesign((current) => ({
      ...current,
      elements: (current.elements ?? []).filter((element) => element.id !== id),
    }));
    setSelectedElementId((current) => (current === id ? null : current));
  }

  function changeLayer(id: string, delta: number) {
    const element = elements.find((item) => item.id === id);
    if (!element) return;
    changeElement(id, { z: Math.min(200, Math.max(0, (element.z ?? 1) + delta)) });
  }

  /** Turn an uploaded picture layer into the full-bleed background photo. */
  function useElementAsBackground(element: InvitationElement) {
    const src = element.src;
    if (element.type !== 'image' || !src) return;

    setDesign((current) => ({
      ...current,
      photo: {
        path: src,
        url: element.url || `/api/media/${src}`,
        fit: 'cover',
        position_x: 50,
        position_y: 50,
        zoom: 1,
        opacity: 1,
      },
      photo_adjust: null,
      photo_as_background: true,
      elements: (current.elements ?? []).filter((item) => item.id !== element.id),
    }));
    setSelectedElementId(null);
  }

  /** Edit a built-in copy block straight from the canvas. */
  function setCanvasText(field: InvitationTextField, value: string) {
    setDesign((current) => {
      if (!current) return current;
      const hidden_text_fields = (current.hidden_text_fields ?? []).filter(
        (item) => item !== field,
      );

      if (field === 'meta' || field === 'deadline') {
        const text_overrides = { ...(current.text_overrides ?? {}) };
        if (value.trim()) text_overrides[field] = value;
        else delete text_overrides[field];
        return { ...current, text_overrides, hidden_text_fields };
      }

      return { ...current, [field]: value, hidden_text_fields };
    });
  }

  function setTextOffset(field: InvitationTextField, offset: InvitationTextOffset) {
    setDesign((current) =>
      current
        ? { ...current, text_offsets: { ...(current.text_offsets ?? {}), [field]: offset } }
        : current,
    );
  }

  function hideTextField(field: InvitationTextField) {
    setDesign((current) =>
      current
        ? { ...current, hidden_text_fields: [...(current.hidden_text_fields ?? []), field] }
        : current,
    );
    setSelectedTextField(null);
  }

  function restoreTextField(field: InvitationTextField) {
    setDesign((current) =>
      current
        ? {
            ...current,
            hidden_text_fields: (current.hidden_text_fields ?? []).filter(
              (item) => item !== field,
            ),
          }
        : current,
    );
  }

  function elementLabel(element: InvitationElement): string {
    if (element.type === 'text') return element.text?.slice(0, 22) || 'Text';
    if (element.type === 'sticker') return `Sticker ${element.sticker ?? ''}`;
    if (element.type === 'shape') return `${element.shape ?? 'rectangle'} shape`;
    return 'Image';
  }

  function handleNameChange(value: string) {
    setName(value);
    setDesign((current) =>
      current.headline === SAMPLE_EVENT.title || current.headline === ''
        ? { ...current, headline: value || SAMPLE_EVENT.title }
        : current,
    );
  }

  /** Leaves the builder for the library; the builder owns its own URL. */
  function closeBuilder() {
    if (mode === 'builder') {
      navigate('/organizer/templates');
      return;
    }
    setOpen(false);
  }

  const previewEvent = { ...SAMPLE_EVENT, title: name.trim() || SAMPLE_EVENT.title };
  const previewWidth = design.orientation === 'landscape' ? 'max-w-[560px]' : 'max-w-[340px]';

  return (
    <>
      {mode === 'builder' ? (
        <PageHeader
          title="New template"
          description="Build your own invitation, add a photo, choose portrait or landscape, and preview it before saving."
          actions={<BackLink to="/organizer/templates" label="Back to templates" />}
        />
      ) : (
        <PageHeader
          title="Templates"
          description="Your saved invitation designs, plus the ready-made ones. Open any design to add a photo, switch portrait or landscape, and download it as PDF, PNG or HTML."
          actions={
            <Button
              onClick={() => navigate('/organizer/templates/new')}
              icon={<Plus size={16} aria-hidden="true" />}
            >
              New template
            </Button>
          }
        />
      )}

      {mode === 'library' && (
        <>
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
              action={<Button onClick={() => navigate('/organizer/templates/new')}>New template</Button>}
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
        </>
      )}

      {/* ── Custom template builder — its own page, never a modal ──── */}
      {open && (
        <div ref={builderRef} className="scroll-mt-4">
          <Card>
            <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <h2 className="font-display text-lg font-bold">New template</h2>
                <p className="rsvp-hint mt-0.5">
                  Build your own invitation, add a photo, choose portrait or landscape, and
                  preview it before saving.
                </p>
              </div>
              <Button variant="secondary" onClick={closeBuilder}>
                Close builder
              </Button>
            </div>

            <div className="flex flex-col gap-4">
          <div className="space-y-4">
            {error && (
              <div role="alert" className="rounded-[var(--radius-sm)] bg-danger-bg p-3 text-sm text-danger">
                {error}
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                label="Template name"
                required
                iconOnly
                icon={<Tag size={16} aria-hidden="true" />}
              >
                {(ids) => (
                  <Input
                    {...ids}
                    value={name}
                    onChange={(event) => handleNameChange(event.target.value)}
                  />
                )}
              </Field>
              <Field label="Theme" iconOnly icon={<Palette size={16} aria-hidden="true" />}>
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

            <Field                label="Event"
                iconOnly
                icon={<CalendarDays size={16} aria-hidden="true" />}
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
              <Field
                label="Starting design"
                iconOnly
                icon={<LayoutTemplate size={16} aria-hidden="true" />}
              >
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
                iconOnly
                icon={<Ratio size={16} aria-hidden="true" />}
                hint="Both formats keep your photo and text."
              />
            </div>

            <Field label="Message" iconOnly icon={<MessageSquare size={16} aria-hidden="true" />}>
              {(ids) => (
                <Input
                  {...ids}
                  maxLength={800}
                  value={design.message}
                  onChange={(event) => patchDesign({ message: event.target.value })}
                />
              )}
            </Field>

            {(design.hidden_text_fields?.length ?? 0) > 0 && (
              <div className="rounded-[var(--radius-sm)] border border-dashed border-line p-2">
                <p className="rsvp-hint mb-1.5">Hidden text — restore any you want back.</p>
                <div className="flex flex-wrap gap-1.5">
                  {design.hidden_text_fields?.map((field) => (
                    <Button
                      key={field}
                      size="sm"
                      variant="ghost"
                      onClick={() => restoreTextField(field)}
                      aria-label={`Restore ${TEXT_FIELD_LABELS[field]}`}
                      title={`Restore ${TEXT_FIELD_LABELS[field]}`}
                      icon={<RotateCcw size={14} aria-hidden="true" />}
                    />
                  ))}
                </div>
              </div>
            )}

            <PhotoEditor
              photo={design.photo ?? null}
              onChange={(photo) => patchDesign({ photo })}
              iconOnly
            />

            {/* Elements & layers — the same freeform tools as the designer. */}
            <div className="rounded-[var(--radius-sm)] border border-line p-3">
              <div className="mb-2 flex items-start justify-between gap-2">
                <div>
                  <p className="rsvp-label mb-0 flex items-center" title="Elements & layers">
                    <Layers size={16} aria-hidden="true" className="shrink-0" />
                    <span className="sr-only">Elements &amp; layers</span>
                  </p>
                  <p className="rsvp-hint mt-0.5">
                    Add text, pictures, shapes and stickers, then drag them on the preview.
                    Double-click a text layer to edit it.
                  </p>
                </div>
                <Badge tone={elements.length ? 'success' : 'neutral'}>
                  <Layers size={11} aria-hidden="true" /> {elements.length}
                </Badge>
              </div>

              <div className="flex flex-wrap gap-1.5">
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={addText}
                  aria-label="Add text"
                  title="Add text"
                  icon={<Type size={14} aria-hidden="true" />}
                />
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => elementFileRef.current?.click()}
                  loading={uploadingElement}
                  aria-label="Add picture"
                  title="Add picture"
                  icon={<ImagePlus size={14} aria-hidden="true" />}
                />
                <input
                  ref={elementFileRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="sr-only"
                  aria-label="Upload a picture element"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) void uploadElementImage(file);
                    event.target.value = '';
                  }}
                />
                {SHAPE_PRESETS.map((shape) => {
                  const ShapeIcon = SHAPE_ICONS[shape];

                  return (
                    <Button
                      key={shape}
                      size="sm"
                      variant="ghost"
                      onClick={() => addShape(shape)}
                      aria-label={`Add ${shape} shape`}
                      title={`Add ${shape} shape`}
                      icon={<ShapeIcon size={14} aria-hidden="true" />}
                    />
                  );
                })}
              </div>

              <div className="mt-3">
                <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                  <p className="rsvp-label mb-0 flex items-center" title="Stickers">
                    <Sticker size={16} aria-hidden="true" className="shrink-0" />
                    <span className="sr-only">Stickers</span>
                  </p>
                  <Select
                    value={stickerSetId}
                    aria-label="Sticker set"
                    className="max-w-[13rem]"
                    onChange={(event) => setStickerSetId(event.target.value)}
                  >
                    {STICKER_SETS.map((set) => (
                      <option key={set.id} value={set.id}>
                        {set.name}
                      </option>
                    ))}
                  </Select>
                </div>
                <ul className="flex flex-wrap gap-1.5">
                  {stickersForSet(stickerSetId).map((sticker) => (
                    <li key={sticker}>
                      <button
                        type="button"
                        onClick={() => addSticker(sticker)}
                        aria-label={`Add ${sticker} sticker`}
                        className="grid h-9 w-9 place-items-center rounded-[var(--radius-sm)] border border-line text-lg transition hover:bg-surface"
                      >
                        {sticker}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-3">
                <p className="rsvp-label flex items-center" title="Layers">
                  <ListOrdered size={16} aria-hidden="true" className="shrink-0" />
                  <span className="sr-only">Layers</span>
                </p>
                {elements.length === 0 ? (
                  <p className="rsvp-hint">Nothing added yet. Use the buttons above to start.</p>
                ) : (
                  <ul className="space-y-1.5">
                    {[...elements]
                      .sort((a, b) => (b.z ?? 0) - (a.z ?? 0))
                      .map((element) => (
                        <li
                          key={element.id}
                          className={`flex items-center justify-between gap-2 rounded-[var(--radius-sm)] border p-2 ${
                            selectedElementId === element.id
                              ? 'border-primary-strong bg-primary-tint'
                              : 'border-line'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => setSelectedElementId(element.id)}
                            className="min-w-0 flex-1 truncate text-left text-sm font-medium"
                          >
                            {element.locked && (
                              <Lock size={12} aria-hidden="true" className="mr-1 inline" />
                            )}
                            {elementLabel(element)}
                          </button>
                          <div className="flex shrink-0 items-center gap-0.5">
                            <button
                              type="button"
                              onClick={() => changeLayer(element.id, 1)}
                              aria-label={`Bring ${elementLabel(element)} forward`}
                              className="rounded-[var(--radius-sm)] p-1.5 text-muted hover:bg-surface hover:text-ink"
                            >
                              <ArrowUp size={13} aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => changeLayer(element.id, -1)}
                              aria-label={`Send ${elementLabel(element)} backward`}
                              className="rounded-[var(--radius-sm)] p-1.5 text-muted hover:bg-surface hover:text-ink"
                            >
                              <ArrowDown size={13} aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => duplicateElement(element)}
                              aria-label={`Duplicate ${elementLabel(element)}`}
                              className="rounded-[var(--radius-sm)] p-1.5 text-muted hover:bg-surface hover:text-ink"
                            >
                              <Copy size={13} aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => changeElement(element.id, { locked: !element.locked })}
                              aria-label={element.locked ? 'Unlock element' : 'Lock element'}
                              className="rounded-[var(--radius-sm)] p-1.5 text-muted hover:bg-surface hover:text-ink"
                            >
                              {element.locked ? (
                                <Unlock size={13} aria-hidden="true" />
                              ) : (
                                <Lock size={13} aria-hidden="true" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteElement(element.id)}
                              aria-label={`Delete ${elementLabel(element)}`}
                              className="rounded-[var(--radius-sm)] p-1.5 text-muted hover:bg-danger-bg hover:text-danger"
                            >
                              <Trash2 size={13} aria-hidden="true" />
                            </button>
                          </div>
                        </li>
                      ))}
                  </ul>
                )}
              </div>

              {selectedElement && (
                <div className="mt-3 space-y-3 rounded-[var(--radius-sm)] border border-line bg-bg p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="rsvp-label mb-0">Selected · {elementLabel(selectedElement)}</p>
                    <div className="flex items-center gap-1">
                      {selectedElement.type === 'image' && (
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => useElementAsBackground(selectedElement)}
                          aria-label="Use as background"
                          title="Use as background"
                          icon={<ImageIcon size={14} aria-hidden="true" />}
                        />
                      )}
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setSelectedElementId(null)}
                        aria-label="Deselect element"
                        title="Deselect element"
                        icon={<X size={14} aria-hidden="true" />}
                      />
                    </div>
                  </div>

                  {selectedElement.type === 'text' && (
                    <>
                      <Field label="Text">
                        {(ids) => (
                          <Textarea
                            {...ids}
                            rows={2}
                            value={selectedElement.text ?? ''}
                            onChange={(event) =>
                              changeElement(selectedElement.id, { text: event.target.value })
                            }
                          />
                        )}
                      </Field>

                      <div className="grid gap-2 sm:grid-cols-3">
                        <Field label="Font">
                          {(ids) => (
                            <TypefacePicker
                              {...ids}
                              value={selectedElement.font ?? design.font}
                              onChange={(font) => changeElement(selectedElement.id, { font })}
                            />
                          )}
                        </Field>
                        <Field label="Size">
                          {(ids) => (
                            <NumberInput
                              {...ids}
                              min={1}
                              max={40}
                              step={0.5}
                              value={selectedElement.font_size ?? 4}
                              onValueChange={(next) =>
                                changeElement(selectedElement.id, { font_size: next })
                              }
                            />
                          )}
                        </Field>
                        <Field label="Colour">
                          {(ids) => (
                            <input
                              {...ids}
                              type="color"
                              value={selectedElement.color ?? design.palette.ink}
                              onChange={(event) =>
                                changeElement(selectedElement.id, { color: event.target.value })
                              }
                              className="rsvp-input h-10 p-1"
                            />
                          )}
                        </Field>
                        <Field label="Align">
                          {(ids) => (
                            <Select
                              {...ids}
                              value={selectedElement.align ?? 'center'}
                              onChange={(event) =>
                                changeElement(selectedElement.id, {
                                  align: event.target.value as 'left' | 'center' | 'right',
                                })
                              }
                            >
                              <option value="left">Left</option>
                              <option value="center">Center</option>
                              <option value="right">Right</option>
                            </Select>
                          )}
                        </Field>
                        <Field label="Weight">
                          {(ids) => (
                            <Select
                              {...ids}
                              value={selectedElement.weight ?? 'normal'}
                              onChange={(event) =>
                                changeElement(selectedElement.id, {
                                  weight: event.target.value as 'normal' | 'bold',
                                })
                              }
                            >
                              <option value="normal">Regular</option>
                              <option value="bold">Bold</option>
                            </Select>
                          )}
                        </Field>
                        <Field label="Spacing">
                          {(ids) => (
                            <NumberInput
                              {...ids}
                              min={-2}
                              max={30}
                              step={0.5}
                              value={selectedElement.letter_spacing ?? 0}
                              onValueChange={(next) =>
                                changeElement(selectedElement.id, { letter_spacing: next })
                              }
                            />
                          )}
                        </Field>
                      </div>

                      <label className="flex items-center gap-2 text-sm font-medium">
                        <input
                          type="checkbox"
                          checked={selectedElement.italic ?? false}
                          onChange={(event) =>
                            changeElement(selectedElement.id, { italic: event.target.checked })
                          }
                        />
                        Italic
                      </label>
                    </>
                  )}

                  {selectedElement.type === 'sticker' && (
                    <div className="grid gap-2 sm:grid-cols-2">
                      <Field label="Sticker character" hint="Any emoji or symbol works.">
                        {(ids) => (
                          <Input
                            {...ids}
                            value={selectedElement.sticker ?? ''}
                            maxLength={8}
                            onChange={(event) =>
                              changeElement(selectedElement.id, { sticker: event.target.value })
                            }
                          />
                        )}
                      </Field>
                      <Field label="Colour" hint="Pick any colour — the sticker follows it.">
                        {(ids) => (
                          <input
                            {...ids}
                            type="color"
                            value={selectedElement.color ?? design.palette.accent}
                            onChange={(event) =>
                              changeElement(selectedElement.id, { color: event.target.value })
                            }
                            className="rsvp-input h-10 p-1"
                          />
                        )}
                      </Field>
                    </div>
                  )}

                  {selectedElement.type === 'shape' && (
                    <div className="grid gap-2 sm:grid-cols-2">
                      <Field label="Shape">
                        {(ids) => (
                          <Select
                            {...ids}
                            value={selectedElement.shape ?? 'rectangle'}
                            onChange={(event) =>
                              changeElement(selectedElement.id, {
                                shape: event.target.value as InvitationElement['shape'],
                              })
                            }
                          >
                            {SHAPE_PRESETS.map((shape) => (
                              <option key={shape} value={shape}>
                                {shape}
                              </option>
                            ))}
                          </Select>
                        )}
                      </Field>
                      <Field label="Fill colour">
                        {(ids) => (
                          <input
                            {...ids}
                            type="color"
                            value={selectedElement.fill ?? design.palette.accent}
                            onChange={(event) =>
                              changeElement(selectedElement.id, { fill: event.target.value })
                            }
                            className="rsvp-input h-10 p-1"
                          />
                        )}
                      </Field>
                    </div>
                  )}

                  {selectedElement.type === 'image' && (
                    <Field
                      label="Image fit"
                      hint="Stretch fills the box in every direction; cover crops instead."
                    >
                      {(ids) => (
                        <Select
                          {...ids}
                          value={selectedElement.image_fit ?? 'cover'}
                          onChange={(event) =>
                            changeElement(selectedElement.id, {
                              image_fit: event.target.value as InvitationElement['image_fit'],
                            })
                          }
                        >
                          <option value="cover">Cover — crop, keep proportions</option>
                          <option value="contain">Contain — fit inside the box</option>
                          <option value="fill">Stretch — fill the box</option>
                        </Select>
                      )}
                    </Field>
                  )}

                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {(['x', 'y', 'w', 'h'] as const).map((key) => (                        <Field key={key} label={key.toUpperCase()}>
                          {(ids) => (
                            <NumberInput
                              {...ids}
                              min={key === 'w' || key === 'h' ? 1 : -25}
                              max={key === 'w' || key === 'h' ? 150 : 125}
                              value={Math.round(selectedElement[key])}
                              onValueChange={(next) =>
                                changeElement(selectedElement.id, {
                                  [key]: next,
                                } as Partial<InvitationElement>)
                              }
                            />
                          )}
                        </Field>
                    ))}
                  </div>

                  <div className="grid gap-2 sm:grid-cols-2">
                    <Field label="Rotation (°)">
                      {(ids) => (
                        <NumberInput
                          {...ids}
                          min={-180}
                          max={180}
                          value={selectedElement.rotation ?? 0}
                          onValueChange={(next) =>
                            changeElement(selectedElement.id, { rotation: next })
                          }
                        />
                      )}
                    </Field>
                    <Field label={`Opacity ${Math.round((selectedElement.opacity ?? 1) * 100)}%`}>
                      {(ids) => (
                        <input
                          {...ids}
                          type="range"
                          min={0}
                          max={1}
                          step={0.05}
                          value={selectedElement.opacity ?? 1}
                          onChange={(event) =>
                            changeElement(selectedElement.id, {
                              opacity: Number(event.target.value),
                            })
                          }
                          className="w-full accent-[var(--primary-strong)]"
                        />
                      )}
                    </Field>
                  </div>
                </div>
              )}
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between">
                <span className="rsvp-label mb-0 flex items-center" title="Blocks">
                  <Blocks size={16} aria-hidden="true" className="shrink-0" />
                  <span className="sr-only">Blocks</span>
                </span>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => setBlocks([...blocks, { type: 'details', title: '' }])}
                  aria-label="Add block"
                  title="Add block"
                  icon={<Plus size={14} aria-hidden="true" />}
                />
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
                      title={`Remove block ${index + 1}`}
                      icon={<Trash2 size={14} aria-hidden="true" />}
                    />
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
            <div ref={previewRef} className={`relative mx-auto w-full ${previewWidth}`}>
              <InvitationCanvas
                design={design}
                event={previewEvent}
                editable
                onFieldChange={setCanvasText}
                onTextFieldFocus={(field) => {
                  setSelectedTextField(field);
                  setSelectedPhoto(false);
                  setSelectedElementId(null);
                }}
                onTextOffsetChange={(field, offset) => setTextOffset(field, offset)}
                onTextDragStart={() => {}}
                onPhotoFocus={() => {
                  setSelectedPhoto(true);
                  setSelectedTextField(null);
                  setSelectedElementId(null);
                }}
                onPhotoOffsetChange={(offset) =>
                  setDesign((current) =>
                    current && current.photo
                      ? { ...current, photo_adjust: offset }
                      : current,
                  )
                }
                onBackgroundFocus={() => {
                  setSelectedPhoto(false);
                  setSelectedTextField(null);
                  setSelectedElementId(null);
                }}
              />
              {!selectedPhoto && photoBox && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute rounded-[4px] border border-dashed"
                  style={{
                    left: photoBox.left,
                    top: photoBox.top,
                    width: photoBox.width,
                    height: photoBox.height,
                    borderColor: design.palette.ink,
                  }}
                />
              )}
              {selectedPhoto && photoBox && (
                <BaseTextHandles
                  field="photo"
                  box={photoBox}
                  offset={design.photo_adjust ?? { x: 0, y: 0 }}
                  canvasWidth={previewCanvasWidth}
                  zoom={1}
                  lockAspect
                  selectionInk={design.palette.ink}
                  selectionBg={design.palette.bg}
                  onChange={(_, offset) =>
                    setDesign((current) =>
                      current ? { ...current, photo_adjust: offset } : current,
                    )
                  }
                  onStart={() => {}}
                  onDelete={() => {
                    patchDesign({ photo: null, photo_adjust: null });
                    setSelectedPhoto(false);
                  }}
                  deleteLabel="Remove photo"
                />
              )}
              {selectedTextField && textBoxes[selectedTextField] && (
                <BaseTextHandles
                  field={selectedTextField}
                  box={textBoxes[selectedTextField]!}
                  offset={design.text_offsets?.[selectedTextField] ?? { x: 0, y: 0 }}
                  canvasWidth={previewCanvasWidth}
                  zoom={1}
                  lockAspect
                  selectionInk={design.palette.ink}
                  selectionBg={design.palette.bg}
                  onDelete={() => hideTextField(selectedTextField)}
                  deleteLabel={`Delete ${TEXT_FIELD_LABELS[selectedTextField]}`}
                  onChange={(field, offset) => setTextOffset(field as InvitationTextField, offset)}
                  onStart={() => {}}
                />
              )}
              <ElementOverlay
                elements={elements}
                selectedId={selectedElementId}
                selectionInk={design.palette.ink}
                selectionBg={design.palette.bg}
                onSelect={(id) => {
                  setSelectedElementId(id);
                  if (id) {
                    setSelectedPhoto(false);
                    setSelectedTextField(null);
                  }
                }}
                onChange={(id, changes) => changeElement(id, changes)}
                onInteractionStart={() => {}}
                onAction={(action, element) => {
                  if (action === 'duplicate') duplicateElement(element);
                  else if (action === 'delete') deleteElement(element.id);
                  else if (action === 'forward') changeLayer(element.id, 1);
                  else if (action === 'backward') changeLayer(element.id, -1);
                  else if (action === 'background') useElementAsBackground(element);
                  else if (action === 'lock') changeElement(element.id, { locked: !element.locked });
                  else if (action === 'rotate') {
                    const next = (((element.rotation ?? 0) + 15 + 180) % 360) - 180;
                    changeElement(element.id, { rotation: Math.round(next) });
                  }
                }}
              />
            </div>
            <p className="rsvp-hint mt-2 text-center">
              Click any text to edit it, or double-click a text layer — changes are previewed live.
            </p>
            <p className="rsvp-hint mt-1 text-center">
              {design.orientation === 'landscape' ? 'Landscape' : 'Portrait'}
              {design.photo ? ' · with photo' : ' · no photo yet'}
            </p>
          </div>
        </div>

            <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-4">
              <Button
                onClick={() => createMutation.mutate()}
                loading={createMutation.isPending}
                disabled={name.trim().length < 2}
              >
                Save template
              </Button>
              <Button variant="secondary" onClick={closeBuilder}>
                Cancel
              </Button>
            </div>
          </Card>
        </div>
      )}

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

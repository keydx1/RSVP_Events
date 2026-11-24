import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronLeft,
  Copy,
  Download,
  Eye,
  FileCode2,
  FileText,
  Frame,
  Image as ImageIcon,
  ImageDown,
  ImagePlus,
  Layers,
  Lock,
  Redo2,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
  Type,
  Undo2,
  Unlock,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { toPng } from 'html-to-image';
import { jsPDF } from 'jspdf';
import { BackLink } from '@/components/ui/BackLink';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card, CardHeader } from '@/components/ui/Card';
import { Button, LinkButton } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Field } from '@/components/ui/Field';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { Select } from '@/components/ui/Select';
import { Modal } from '@/components/ui/Modal';
import { ErrorState, Skeleton } from '@/components/ui/States';
import { InvitationCanvas } from '@/features/invitation/InvitationCanvas';
import { ElementOverlay } from '@/features/invitation/ElementOverlay';
import { BaseTextHandles } from '@/features/invitation/BaseTextHandles';
import type { BaseTextBox } from '@/features/invitation/BaseTextHandles';
import { OrientationToggle } from '@/features/invitation/OrientationToggle';
import { PhotoEditor } from '@/features/invitation/PhotoEditor';
import { TypefacePicker } from '@/features/invitation/TypefacePicker';
import {
  INVITATION_PRESETS,
  PALETTE_SWATCHES,
  SAMPLE_EVENT,
  SHAPE_PRESETS,
  createDesignFromPreset,
  findPreset,
} from '@/features/invitation/presets';
import { STICKER_SETS, stickersForSet } from '@/features/invitation/stickers';
import {
  CATALOG_TEMPLATES,
  catalogPreviewEvent,
  findCatalogTemplate,
} from '@/features/invitation/catalog';
import {
  isCatalogId,
  resolveStarter,
  starterLabel,
} from '@/features/invitation/templateRegistry';
import { designFromTemplate } from '@/features/invitation/designFromTemplate';
import {
  getEvent,
  listEvents,
  listOrganizerTemplates,
  saveOrganizerTemplate,
  updateOrganizerTemplate,
  uploadTemplatePhoto,
} from '@/api/organizer';
import { toApiError } from '@/api/client';
import { QUERY_KEYS } from '@/lib/constants';
import { toast } from '@/stores/toastStore';
import { useAuthStore } from '@/stores/authStore';
import type {
  InvitationDesign,
  InvitationElement,
  InvitationOrientation,
  InvitationTextField,
  InvitationTextOffset,
} from '@/types/models';

type ExportKind = 'png' | 'pdf' | 'html';

const TEXT_FIELD_LABELS: Record<InvitationTextField, string> = {
  subtitle: 'Eyebrow line',
  headline: 'Headline',
  meta: 'Date & venue',
  message: 'Message',
  footer: 'Footer',
  deadline: 'RSVP deadline',
};

function triggerDownload(href: string, filename: string) {
  const anchor = document.createElement('a');
  anchor.href = href;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
}

/** Wraps the inline-styled canvas markup into a file that opens in any browser. */
function standaloneHtml(markup: string, title: string, background: string): string {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
</head>
<body style="margin:0;min-height:100vh;display:grid;place-items:center;background:${background};padding:24px;box-sizing:border-box">
<div style="width:min(680px,100%)">${markup}</div>
</body>
</html>`;
}

export function TemplateDesignerPage() {
  const { id, presetId } = useParams<{ id: string; presetId: string }>();
  const navigate = useNavigate();
  const eventId = id ?? '';
  // Template mode edits a provided design on its own — no event is needed — so
  // it can be customised and downloaded straight from Templates.
  const isTemplateMode = Boolean(presetId) && !id;
  const [searchParams] = useSearchParams();
  const requestedPreset = searchParams.get('preset');
  // Only an explicit ?orientation=… overrides the design's own layout, so a
  // landscape catalog artwork is never forced into a portrait frame.
  const hasRequestedOrientation = searchParams.has('orientation');
  const requestedOrientation: InvitationOrientation =
    searchParams.get('orientation') === 'landscape' ? 'landscape' : 'portrait';
  const queryClient = useQueryClient();
  const user = useAuthStore((state) => state.user);

  const [design, setDesign] = useState<InvitationDesign | null>(null);
  const [exporting, setExporting] = useState<ExportKind | null>(null);
  const [applyOpen, setApplyOpen] = useState(false);
  const [applyEventId, setApplyEventId] = useState('');
  const [templateName, setTemplateName] = useState('');
  const previewRef = useRef<HTMLDivElement>(null);

  // Drag-and-drop layer state: selection, zoom, preview mode and history.
  const [selectedElementId, setSelectedElementId] = useState<string | null>(null);
  const [zoom, setZoom] = useState(100);
  const [previewMode, setPreviewMode] = useState(false);
  // Corner drags keep the picture's ratio unless the organizer unlocks it
  // (Shift always keeps it for one gesture). Side handles stretch freely.
  const [lockAspect, setLockAspect] = useState(true);
  // Copy/paste clipboard for text and picture elements (keyboard + buttons).
  const [elementClipboard, setElementClipboard] = useState<InvitationElement | null>(null);
  // The built-in copy block whose picture-style handles are showing.
  const [selectedTextField, setSelectedTextField] = useState<InvitationTextField | null>(null);
  const [selectedPhoto, setSelectedPhoto] = useState(false);
  const [selectedBackground, setSelectedBackground] = useState(false);
  const [baseTextBoxes, setBaseTextBoxes] = useState<
    Partial<Record<InvitationTextField, BaseTextBox>>
  >({});
  const [photoBox, setPhotoBox] = useState<BaseTextBox | null>(null);
  const [baseCanvasWidth, setBaseCanvasWidth] = useState(0);
  const [uploadingElement, setUploadingElement] = useState(false);
  const elementFileRef = useRef<HTMLInputElement>(null);
  // The chosen catalog design leads with its event type's sticker set, and the
  // dropdown still offers all 30 event types from the design set.
  const [stickerSetId, setStickerSetId] = useState('general');
  useEffect(() => {
    const eventType = findCatalogTemplate(design?.preset)?.eventType;
    if (eventType) setStickerSetId(eventType);
  }, [design?.preset]);
  const undoStack = useRef<InvitationDesign[]>([]);
  const redoStack = useRef<InvitationDesign[]>([]);

  // A numeric :presetId opens one of the organizer's saved templates from the
  // library; a name like "garden" opens that ready-made design instead.
  const savedTemplateId =
    isTemplateMode && presetId && /^\d+$/.test(presetId) ? Number(presetId) : null;

  const eventQuery = useQuery({
    queryKey: QUERY_KEYS.organizerEvent(eventId),
    queryFn: () => getEvent(eventId),
    enabled: Boolean(eventId) && !isTemplateMode,
  });

  const eventsQuery = useQuery({
    queryKey: QUERY_KEYS.organizerEvents({ per_page: 100 }),
    queryFn: () => listEvents({ per_page: 100 }),
    enabled: isTemplateMode,
  });

  const savedTemplatesQuery = useQuery({
    queryKey: QUERY_KEYS.organizerTemplates,
    queryFn: listOrganizerTemplates,
    enabled: Boolean(savedTemplateId),
  });

  const savedTemplate = savedTemplateId
    ? savedTemplatesQuery.data?.find((template) => template.id === savedTemplateId)
    : undefined;

  // A catalog design previews with its own sample headline and venue; the 10
  // legacy presets and saved templates keep the neutral library sample.
  const catalogItem = findCatalogTemplate(presetId);
  const previewEvent = useMemo(
    () => (catalogItem ? catalogPreviewEvent(catalogItem) : SAMPLE_EVENT),
    [catalogItem],
  );
  const event = isTemplateMode ? previewEvent : eventQuery.data;

  // Opening another design (or moving from a template to an event) rebuilds
  // the canvas from the new source instead of keeping the previous draft.
  useEffect(() => {
    setDesign(null);
    setTemplateName('');
    setSelectedElementId(null);
    setSelectedBackground(false);
    undoStack.current = [];
    redoStack.current = [];
  }, [presetId, id]);

  // A saved design wins; then a design picked from the gallery; otherwise
  // continue editing the applied design, or start with the first preset.
  useEffect(() => {
    if (!event || design) return;

    if (isTemplateMode) {
      if (savedTemplateId) {
        if (!savedTemplate) return; // library still loading

        setDesign(designFromTemplate(savedTemplate));
        setTemplateName(savedTemplate.name);
        return;
      }

      const picked =
        isCatalogId(presetId) || INVITATION_PRESETS.some((preset) => preset.id === presetId)
          ? (presetId ?? 'garden')
          : 'garden';
      // The gallery's orientation toggle arrives as ?orientation=…
      const starter = resolveStarter(picked, event);
      setDesign(
        hasRequestedOrientation ? { ...starter, orientation: requestedOrientation } : starter,
      );
      return;
    }

    const picked =
      isCatalogId(requestedPreset) ||
      INVITATION_PRESETS.some((preset) => preset.id === requestedPreset)
        ? requestedPreset
        : null;
    setDesign(
      picked
        ? resolveStarter(picked, event)
        : (event.template?.design ?? createDesignFromPreset('garden', event)),
    );
  }, [
    event,
    design,
    requestedPreset,
    requestedOrientation,
    hasRequestedOrientation,
    isTemplateMode,
    presetId,
    savedTemplateId,
    savedTemplate,
  ]);

  // Pre-select the first event when the apply dialog opens.
  useEffect(() => {
    if (!applyOpen || applyEventId) return;
    const first = eventsQuery.data?.items[0];
    if (first) setApplyEventId(String(first.id));
  }, [applyOpen, applyEventId, eventsQuery.data]);

  const saveMutation = useMutation({
    mutationFn: () => {
      if (!event || !design) throw new Error('Design is not ready yet.');
      const editableTemplate =
        event.template?.scope === 'organizer' && event.template.owner_id === user?.id
          ? event.template.id
          : undefined;

      return saveOrganizerTemplate({
        name: `${event.title} · ${starterLabel(design.preset)}`,
        design,
        event_id: Number(eventId),
        theme_id: event.theme_id,
        template_id: editableTemplate,
      });
    },
    onSuccess: () => {
      toast.success('Design saved and applied to this event.');
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.organizerEvent(eventId) });
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.organizerTemplates });
    },
    onError: (caught) => toast.error(toApiError(caught).message),
  });

  // Template mode also saves to the organizer's library on its own, so a new
  // design can be kept (with its photo and orientation) without an event, and
  // a saved template is updated in place instead of duplicated.
  const saveLibraryMutation = useMutation({
    mutationFn: () => {
      if (!design) throw new Error('Design is not ready yet.');
      const payload = { name: templateName.trim(), design };

      return savedTemplateId
        ? updateOrganizerTemplate(savedTemplateId, payload)
        : saveOrganizerTemplate(payload);
    },
    onSuccess: () => {
      toast.success(savedTemplateId ? 'Template updated.' : 'Template saved to your library.');
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.organizerTemplates });
      navigate('/organizer/templates');
    },
    onError: (caught) => toast.error(toApiError(caught).message),
  });

  // Template mode has no event of its own, so applying is the step that saves
  // the customised design onto whichever event the organizer picks.
  const applyMutation = useMutation({
    mutationFn: async () => {
      if (!design) throw new Error('Design is not ready yet.');
      const target = await getEvent(applyEventId);
      const editableTemplate =
        target.template?.scope === 'organizer' && target.template.owner_id === user?.id
          ? target.template.id
          : undefined;

      // A catalog design previews with sample copy. Applying it must swap the
      // sample headline for the real event title, even when it was saved to the
      // library first and still carries the sample line.
      const catalogStarter = findCatalogTemplate(design.preset);
      const targetDesign =
        catalogStarter && design.headline === catalogStarter.sample.headline
          ? {
              ...design,
              headline: target.title.trim() || design.headline,
              message: target.description?.trim().slice(0, 320) || design.message,
            }
          : design;

      return saveOrganizerTemplate({
        design: targetDesign,
        event_id: target.id,
        ...(savedTemplateId
          ? { template_id: savedTemplateId }
          : {
              name: `${target.title} · ${starterLabel(design.preset)}`,
              theme_id: target.theme_id,
              ...(editableTemplate ? { template_id: editableTemplate } : {}),
            }),
      });
    },
    onSuccess: () => {
      toast.success('Design applied to the event.');
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.organizerTemplates });
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.organizerEvent(applyEventId) });
      setApplyOpen(false);
      navigate(`/organizer/events/${applyEventId}`);
    },
    onError: (caught) => toast.error(toApiError(caught).message),
  });

  /* ── Undo / redo ────────────────────────────────────────────────
   * One snapshot per user action. Element drags snapshot once, on pointer
   * down, so moving a sticker across the canvas undoes as a single step.
   */
  function remember(snapshot: InvitationDesign) {
    undoStack.current = [...undoStack.current.slice(-49), snapshot];
    redoStack.current = [];
  }

  function replaceDesign(next: InvitationDesign, record = true) {
    if (!design) return;
    if (record) remember(design);
    setDesign(next);
  }

  function undo() {
    const previous = undoStack.current.pop();
    if (!previous || !design) return;
    redoStack.current.push(design);
    setDesign(previous);
  }

  function redo() {
    const next = redoStack.current.pop();
    if (!next || !design) return;
    undoStack.current.push(design);
    setDesign(next);
  }

  function patch(next: Partial<InvitationDesign>) {
    if (!design) return;
    replaceDesign({ ...design, ...next });
  }

  function patchPalette(next: Partial<InvitationDesign['palette']>) {
    if (!design) return;
    replaceDesign({
      ...design,
      palette: { ...design.palette, ...next },
      // A palette choice always includes its background.
      ...(next.bg ? { background_removed: false } : {}),
    });
  }

  function handleFieldChange(field: InvitationTextField, value: string) {
    setTextFieldValue(field, value);
  }

  /** Typing in a hidden field brings it back instead of staying invisible. */
  function setTextFieldValue(field: InvitationTextField, value: string) {
    if (!design) return;
    const hidden_text_fields = (design.hidden_text_fields ?? []).filter((item) => item !== field);

    // The date/venue and deadline lines are rendered from the event, so an
    // edited version is saved as an override; clearing it restores the event.
    if (field === 'meta' || field === 'deadline') {
      const text_overrides = { ...(design.text_overrides ?? {}) };
      if (value.trim()) text_overrides[field] = value;
      else delete text_overrides[field];
      replaceDesign({ ...design, text_overrides, hidden_text_fields });
      return;
    }

    replaceDesign({
      ...design,
      [field]: value,
      hidden_text_fields,
    });
  }

  function hideTextField(field: InvitationTextField) {
    if (!design || (design.hidden_text_fields ?? []).includes(field)) return;
    replaceDesign({
      ...design,
      hidden_text_fields: [...(design.hidden_text_fields ?? []), field],
    });
    setSelectedTextField(null);
    setSelectedBackground(false);
  }

  function restoreTextField(field: InvitationTextField) {
    if (!design) return;
    replaceDesign({
      ...design,
      hidden_text_fields: (design.hidden_text_fields ?? []).filter((item) => item !== field),
    });
  }

  function removePhoto() {
    if (!design) return;
    replaceDesign({ ...design, photo: null, photo_adjust: null, photo_as_background: false });
    setSelectedPhoto(false);
  }

  function setPhotoAsBackground(next: boolean) {
    if (!design?.photo) return;
    replaceDesign({ ...design, photo_as_background: next });
    setSelectedPhoto(!next);
    setSelectedBackground(next);
    setSelectedTextField(null);
    setSelectedElementId(null);
  }

  /** Turn any uploaded picture layer into the draggable full-bleed background. */
  function useElementAsBackground(element: InvitationElement) {
    if (!design || element.type !== 'image' || !element.src) return;

    replaceDesign({
      ...design,
      photo: {
        path: element.src,
        url: element.url || `/api/media/${element.src}`,
        fit: 'cover',
        position_x: 50,
        position_y: 50,
        zoom: 1,
      },
      photo_adjust: null,
      photo_as_background: true,
      elements: (design.elements ?? []).filter((item) => item.id !== element.id),
    });
    setSelectedElementId(null);
    setSelectedPhoto(false);
    setSelectedBackground(true);
    setSelectedTextField(null);
  }

  function removeBackground() {
    if (!design || design.background_removed) return;
    replaceDesign({ ...design, background_removed: true });
  }

  function restoreBackground() {
    if (!design) return;
    replaceDesign({ ...design, background_removed: false });
  }

  function applyPreset(presetId: string) {
    if (!event || !design) return;
    const preset = findPreset(presetId);
    replaceDesign({
      ...design,
      preset: preset.id,
      subtitle: preset.subtitle,
      footer: preset.footer,
      palette: { ...preset.palette },
      font: preset.font,
      align: preset.align,
      ornament: preset.ornament,
    });
  }

  /* ── Freeform elements ────────────────────────────────────────── */

  const elements = design?.elements ?? [];
  const selectedElement = elements.find((element) => element.id === selectedElementId) ?? null;

  function elementId(): string {
    return `el-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  }

  function nextLayer(): number {
    return Math.max(0, ...elements.map((element) => element.z ?? 0)) + 1;
  }

  function setElements(next: InvitationElement[], record = true) {
    if (!design) return;
    replaceDesign({ ...design, elements: next }, record);
  }

  function changeElement(id: string, changes: Partial<InvitationElement>, record = true) {
    if (!design) return;
    setElements(
      (design.elements ?? []).map((element) =>
        element.id === id ? { ...element, ...changes } : element,
      ),
      record,
    );
  }

  function addElement(element: InvitationElement) {
    setElements([...(design?.elements ?? []), element]);
    setSelectedElementId(element.id);
    setPreviewMode(false);
  }

  function setTextOffset(field: InvitationTextField, offset: InvitationTextOffset) {
    setDesign((current) =>
      current
        ? {
            ...current,
            text_offsets: { ...(current.text_offsets ?? {}), [field]: offset },
          }
        : current,
    );
  }

  function addText() {
    if (!design) return;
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
    if (!design) return;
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
    if (!design) return;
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
    if (!design) return;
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
      toast.error(toApiError(caught).message);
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
    setElements((design?.elements ?? []).filter((element) => element.id !== id));
    if (selectedElementId === id) setSelectedElementId(null);
  }

  function changeLayer(id: string, delta: number) {
    const element = elements.find((item) => item.id === id);
    if (!element) return;
    changeElement(id, { z: Math.min(200, Math.max(0, (element.z ?? 1) + delta)) });
  }

  function copySelectedElement() {
    if (!selectedElement) return;
    setElementClipboard(selectedElement);
    toast.success('Element copied. Paste it with Ctrl/⌘ + V.');
  }

  function pasteElement() {
    if (!elementClipboard) return;

    addElement({
      ...elementClipboard,
      id: elementId(),
      x: Math.min(125, elementClipboard.x + 2),
      y: Math.min(125, elementClipboard.y + 2),
      z: nextLayer(),
      locked: false,
    });
    toast.success('Pasted a copy.');
  }

  /** Drop plain text copied from anywhere onto the canvas as a new text layer. */
  function pasteTextAsElement(text: string) {
    if (!design) return;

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
      text: text.slice(0, 500),
      font: design.font,
      font_size: 5.5,
      color: design.palette.ink,
      align: design.align,
      weight: 'normal',
      italic: false,
      underline: false,
      letter_spacing: 0,
    });
    toast.success('Text pasted onto the canvas.');
  }

  // Measure the rendered copy blocks so their handles sit exactly on the type
  // after a drag, a resize, zooming or a font change.
  useLayoutEffect(() => {
    if (previewMode || !design) {
      setBaseTextBoxes({});
      setPhotoBox(null);
      setBaseCanvasWidth(0);
      return;
    }

    const canvas = previewRef.current?.querySelector<HTMLElement>('[data-invitation-canvas]');
    if (!canvas) return;

    let cancelled = false;

    const measure = () => {
      if (cancelled) return;
      const canvasRect = canvas.getBoundingClientRect();
      const zoomFactor = zoom / 100 || 1;
      if (!canvasRect.width || !canvasRect.height) return;

      const boxes: Partial<Record<InvitationTextField, BaseTextBox>> = {};

      canvas.querySelectorAll<HTMLElement>('[data-text-field]').forEach((node) => {
        const field = node.dataset.textField as InvitationTextField | undefined;
        if (!field) return;

        const rect = node.getBoundingClientRect();
        boxes[field] = {
          left: (rect.left - canvasRect.left) / zoomFactor,
          top: (rect.top - canvasRect.top) / zoomFactor,
          width: rect.width / zoomFactor,
          height: rect.height / zoomFactor,
        };
      });

      const photoNode = canvas.querySelector<HTMLElement>('[data-photo-block]');
      if (photoNode) {
        const rect = photoNode.getBoundingClientRect();
        setPhotoBox({
          left: (rect.left - canvasRect.left) / zoomFactor,
          top: (rect.top - canvasRect.top) / zoomFactor,
          width: rect.width / zoomFactor,
          height: rect.height / zoomFactor,
        });
      } else {
        setPhotoBox(null);
      }

      setBaseCanvasWidth(canvasRect.width / zoomFactor);
      setBaseTextBoxes(boxes);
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

    return () => {
      cancelled = true;
      observer.disconnect();
    };
  }, [design, previewMode, zoom]);

  // Pasting copied text on the canvas creates a text layer. Native paste inside
  // an input, textarea or inline text editor is left untouched.
  useEffect(() => {
    if (!design || previewMode) return;

    function onPaste(event: ClipboardEvent) {
      const target = event.target as HTMLElement | null;
      const typing =
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);

      if (typing) return;

      const text = event.clipboardData?.getData('text/plain')?.trim();
      if (!text) return;

      event.preventDefault();
      pasteTextAsElement(text);
    }

    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [design, previewMode]);

  // Canva-style shortcuts. Inputs, textareas and the invitation's inline text
  // editors keep their native copy/paste; the canvas shortcuts only apply when
  // focus is on the editor itself.
  useEffect(() => {
    if (!design) return;

    function onKeyDown(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      const typing =
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);

      if (previewMode || typing) return;

      const modifier = event.ctrlKey || event.metaKey;
      const key = event.key.toLowerCase();

      if (modifier && key === 'z') {
        event.preventDefault();
        if (event.shiftKey) redo();
        else undo();
        return;
      }

      if (modifier && key === 'y') {
        event.preventDefault();
        redo();
        return;
      }

      if (modifier && key === 'c' && selectedElement) {
        event.preventDefault();
        setElementClipboard(selectedElement);
        toast.success('Element copied.');
        return;
      }

      if (modifier && key === 'v' && elementClipboard) {
        event.preventDefault();
        pasteElement();
        return;
      }

      if (modifier && key === 'd' && selectedElement) {
        event.preventDefault();
        duplicateElement(selectedElement);
        return;
      }

      if (event.key === 'Delete' || event.key === 'Backspace') {
        if (selectedTextField) {
          event.preventDefault();
          hideTextField(selectedTextField);
          return;
        }

        if (selectedPhoto) {
          event.preventDefault();
          removePhoto();
          return;
        }

        if (selectedBackground) {
          event.preventDefault();
          removeBackground();
          return;
        }

        if (selectedElement) {
          event.preventDefault();
          deleteElement(selectedElement.id);
        }
      }
    }

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    design,
    selectedElement,
    selectedTextField,
    selectedPhoto,
    selectedBackground,
    elementClipboard,
    previewMode,
  ]);

  function elementLabel(element: InvitationElement): string {
    if (element.type === 'text') return element.text?.slice(0, 22) || 'Text';
    if (element.type === 'sticker') return `Sticker ${element.sticker ?? ''}`;
    if (element.type === 'shape') return `${element.shape ?? 'rectangle'} shape`;
    return 'Image';
  }

  async function exportAs(kind: ExportKind) {
    if (!event || !design || !previewRef.current) return;
    setExporting(kind);

    try {
      const base = isTemplateMode ? design.preset : event.slug || 'invitation';

      if (kind === 'html') {
        // Editing frames, handles and the trash button never belong in the
        // downloaded file, so strip the marked overlays before serialising.
        const exportRoot = previewRef.current.cloneNode(true) as HTMLElement;
        exportRoot
          .querySelectorAll('[data-export-ignore="true"]')
          .forEach((node) => node.remove());
        const html = standaloneHtml(
          exportRoot.outerHTML,
          event.title,
          design.background_removed ? 'transparent' : design.palette.bg,
        );
        const url = URL.createObjectURL(new Blob([html], { type: 'text/html' }));
        triggerDownload(url, `${base}-invitation.html`);
        // Revoking synchronously cancels the download in Chromium.
        window.setTimeout(() => URL.revokeObjectURL(url), 2000);
        toast.success('HTML file downloaded.');
        return;
      }

      // The canvas only uses system fonts, so skipping font embedding keeps
      // the capture fast and avoids cross-origin stylesheet fetches.
      const dataUrl = await toPng(previewRef.current, {
        pixelRatio: 2,
        skipFonts: true,
        backgroundColor: design.background_removed ? undefined : design.palette.bg,
        // Editing handles never belong in an exported invitation.
        filter: (node) => (node as HTMLElement).dataset?.exportIgnore !== 'true',
      });

      if (kind === 'png') {
        triggerDownload(dataUrl, `${base}-invitation.png`);
        toast.success('PNG downloaded.');
        return;
      }

      // The PDF matches the chosen orientation and aspect (16:9 landscape or
      // 3:4 portrait) so the design is never squeezed out of proportion.
      const landscape = design.orientation === 'landscape';
      const pageWidth = landscape ? 960 : 540;
      const pageHeight = landscape ? 540 : 720;
      const pdf = new jsPDF({
        orientation: landscape ? 'landscape' : 'portrait',
        unit: 'pt',
        format: [pageWidth, pageHeight],
      });
      pdf.addImage(dataUrl, 'PNG', 0, 0, pageWidth, pageHeight);
      pdf.save(`${base}-invitation.pdf`);
      toast.success('PDF downloaded.');
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'Could not export the invitation. Try again.',
      );
    } finally {
      setExporting(null);
    }
  }

  if (!isTemplateMode && eventQuery.isError) {
    return <ErrorState title="Event not found" onRetry={() => void eventQuery.refetch()} />;
  }

  if (savedTemplateId && !savedTemplatesQuery.isLoading && !savedTemplate) {
    return (
      <ErrorState
        title="Template not found"
        message="This template was deleted or belongs to someone else."
        onRetry={() => void savedTemplatesQuery.refetch()}
      />
    );
  }

  if (eventQuery.isLoading || !design) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-9 w-64" />
        <Skeleton className="h-64" />
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,380px)]">
          <Skeleton className="h-96" />
          <Skeleton className="h-96" />
        </div>
      </div>
    );
  }

  if (!event) {
    return <ErrorState title="Event not found" onRetry={() => void eventQuery.refetch()} />;
  }

  const currentCatalogItem = findCatalogTemplate(design.preset);
  // Back returns to where the design was opened: the catalog's own event-type
  // section (wedding, birthday, …) for a catalog design, the library for a
  // ready-made or saved design, or the event's theme & template page.
  const backCatalogType = isCatalogId(presetId)
    ? (catalogItem?.eventType ?? currentCatalogItem?.eventType)
    : undefined;
  const backHref = isTemplateMode
    ? backCatalogType
      ? `/organizer/templates/catalog?type=${backCatalogType}`
      : '/organizer/templates'
    : `/organizer/events/${eventId}/design`;
  const backLabel = backCatalogType
    ? 'Back to template catalog'
    : isTemplateMode
      ? 'Back to templates'
      : 'Back to theme & template';
  const canUndo = undoStack.current.length > 0;
  const canRedo = redoStack.current.length > 0;
  const selectionLabel = selectedTextField
    ? `${TEXT_FIELD_LABELS[selectedTextField]} selected`
    : selectedPhoto
      ? 'Photo selected'
      : selectedBackground
        ? design.photo_as_background
          ? 'Photo background — drag to reposition, drag off to remove'
          : design.background_removed
            ? 'Background removed'
            : 'Background selected'
        : '';

  return (
    <>
      <PageHeader
        title={isTemplateMode ? 'Edit invitation design' : 'Invitation designer'}
        description={
          isTemplateMode
            ? `Customise ${starterLabel(design.preset)} — add a photo, switch portrait/landscape, edit the text, then save or download it.${catalogItem ? ' The headline, tagline and venue shown are sample details until you apply the design.' : ''}`
            : 'Pick a design, add a photo, choose portrait or landscape, make it yours, then save and apply it to the event.'
        }
        breadcrumb={
          <BackLink to={backHref} label={backLabel} />
        }
        actions={
          <>
            {catalogItem && <Badge tone="mark">Sample details</Badge>}
            <Badge tone={isTemplateMode ? 'info' : event.template?.design ? 'success' : 'neutral'}>
              {isTemplateMode
                ? savedTemplate?.name ?? starterLabel(design.preset)
                : event.template?.design
                  ? 'Design applied'
                  : 'Not applied yet'}
            </Badge>
            {isTemplateMode ? (
              <Button
                onClick={() => setApplyOpen(true)}
                icon={<Sparkles size={16} aria-hidden="true" />}
              >
                Apply to an event
              </Button>
            ) : (
              <Button
                onClick={() => saveMutation.mutate()}
                loading={saveMutation.isPending}
                icon={<Save size={16} aria-hidden="true" />}
              >
                Save &amp; apply
              </Button>
            )}
          </>
        }
      />

      {/* ── Editing board ────────────────────────────────────────────
       * One board for both orientations, so switching never moves or resizes
       * the frame. Inside it the plate changes shape:
       *  - landscape is 16:9 and spans the board, like a desktop screen;
       *  - portrait is 3:4 and stands at the width of a large phone.
       *
       * The board has a fixed height and a fixed shape in both modes, so only
       * the artwork turns. `previewRef` wraps the canvas alone — never the
       * mount — so an exported PNG keeps the design's real ratio and no empty
       * mat around it.
       */}
      <Card compact className="mb-3">
        <CardHeader
          compact
          title="Live preview"
          description={
            previewMode
              ? 'Preview mode — exactly what guests receive.'
              : 'Click any text, the photo or the background — then drag, stretch or delete it.'
          }
          actions={<Badge tone="info">{starterLabel(design.preset)}</Badge>}
        />

        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-sm)] border border-line bg-bg p-1.5">
          <div className="flex flex-wrap items-center gap-1">
            <LinkButton
              to={backHref}
              size="sm"
              variant="ghost"
              ariaLabel="Back"
              icon={<ChevronLeft size={14} aria-hidden="true" />}
            />
            <span className="mx-0.5 h-5 w-px bg-line" aria-hidden="true" />
            <Button
              size="sm"
              variant="ghost"
              onClick={undo}
              disabled={!canUndo}
              aria-label="Undo last change"
              title="Undo (Ctrl/⌘ + Z)"
              icon={<Undo2 size={14} aria-hidden="true" />}
            >
              Undo
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={redo}
              disabled={!canRedo}
              aria-label="Redo last change"
              title="Redo (Ctrl/⌘ + Shift + Z)"
              icon={<Redo2 size={14} aria-hidden="true" />}
            >
              Redo
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setZoom((value) => Math.max(50, value - 10))}
              aria-label="Zoom out"
              icon={<ZoomOut size={14} aria-hidden="true" />}
            >
              <span className="sr-only">Zoom out</span>
            </Button>
            <span className="px-0.5 text-xs font-semibold tabular-nums" aria-live="polite">
              {zoom}%
            </span>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setZoom((value) => Math.min(150, value + 10))}
              aria-label="Zoom in"
              icon={<ZoomIn size={14} aria-hidden="true" />}
            >
              <span className="sr-only">Zoom in</span>
            </Button>
            <label className="flex items-center gap-1.5 rounded-[4px] px-1.5 text-xs font-semibold">
              <input
                type="checkbox"
                checked={lockAspect}
                onChange={(inputEvent) => setLockAspect(inputEvent.target.checked)}
              />
              Lock ratio
            </label>
            <Button
              size="sm"
              variant={previewMode ? 'primary' : 'secondary'}
              onClick={() => setPreviewMode((value) => !value)}
              icon={<Eye size={14} aria-hidden="true" />}
            >
              {previewMode ? 'Exit preview' : 'Preview'}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                if (!event || !design) return;
                replaceDesign(resolveStarter(design.preset, event));
                setSelectedElementId(null);
                setSelectedTextField(null);
                setSelectedPhoto(false);
                setSelectedBackground(false);
                setPreviewMode(false);
              }}
              icon={<RotateCcw size={14} aria-hidden="true" />}
            >
              Reset design
            </Button>
          </div>
          <Badge tone={elements.length ? 'success' : 'neutral'}>
            <Layers size={11} aria-hidden="true" /> {elements.length} element{elements.length === 1 ? '' : 's'}
          </Badge>
        </div>

        {!previewMode && (selectedTextField || selectedPhoto || selectedBackground) && (
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-sm)] border border-primary-strong/40 bg-primary-tint px-2 py-1.5">
            <span className="text-xs font-semibold text-primary-strong">{selectionLabel}</span>
            <div className="flex flex-wrap items-center gap-1">
              {selectedBackground && design.photo && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setPhotoAsBackground(!design.photo_as_background)}
                  icon={
                    design.photo_as_background ? (
                      <Frame size={14} aria-hidden="true" />
                    ) : (
                      <ImageIcon size={14} aria-hidden="true" />
                    )
                  }
                >
                  {design.photo_as_background ? 'Use framed photo' : 'Use photo as background'}
                </Button>
              )}
              {selectedBackground && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={design.background_removed ? restoreBackground : removeBackground}
                  icon={
                    design.background_removed ? (
                      <RotateCcw size={14} aria-hidden="true" />
                    ) : (
                      <Trash2 size={14} aria-hidden="true" />
                    )
                  }
                >
                  {design.background_removed ? 'Restore background' : 'Remove background'}
                </Button>
              )}
              {selectedPhoto && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={removePhoto}
                  icon={<Trash2 size={14} aria-hidden="true" />}
                >
                  Remove photo
                </Button>
              )}
              {selectedTextField && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => hideTextField(selectedTextField)}
                  icon={<Trash2 size={14} aria-hidden="true" />}
                >
                  Delete text
                </Button>
              )}
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  setSelectedTextField(null);
                  setSelectedPhoto(false);
                  setSelectedBackground(false);
                }}
              >
                Deselect
              </Button>
            </div>
          </div>
        )}

        {/*
         * The board is a monitor stand. Landscape is a normal 16:9 monitor and
         * fills the width; portrait is the same monitor turned upright — a wide
         * 3:4 plate that grows with the screen instead of a fixed small card.
         * The plate is width-driven at every size so it never sits in a wide
         * empty mat, and phone widths are always fully used.
         */}
        <div
          className="mx-auto flex w-full items-center justify-center overflow-hidden rounded-[16px] border border-line bg-bg p-1.5 shadow-[var(--shadow-sm)] sm:p-2"
          style={{ zoom: zoom / 100 }}
        >
          <div
            key={design.orientation}
            className={`rsvp-preview-plate relative overflow-hidden rounded-[20px] shadow-[0_16px_40px_-24px_rgba(0,0,0,0.55)] ${
              selectedBackground && !previewMode ? 'ring-2 ring-primary-strong' : ''
            } ${
              design.orientation === 'landscape'
                ? 'aspect-video w-full'
                : 'aspect-[3/4] w-full max-w-[300px] sm:max-w-[380px] lg:max-w-[460px]'
            }`}
            style={
              design.background_removed
                ? {
                    backgroundImage:
                      'repeating-conic-gradient(var(--line) 0% 25%, transparent 0% 50%)',
                    backgroundSize: '16px 16px',
                  }
                : undefined
            }
          >
            <div ref={previewRef} className="relative w-full">
              <InvitationCanvas
                design={design}
                event={event}
                guest={null}
                editable={!previewMode}
                onFieldChange={handleFieldChange}
                onTextOffsetChange={(field, offset) =>
                  setDesign((current) =>
                    current
                      ? {
                          ...current,
                          text_offsets: { ...(current.text_offsets ?? {}), [field]: offset },
                        }
                      : current,
                  )
                }
                onTextDragStart={() => {
                  if (design) remember(design);
                }}
                onTextFieldFocus={(field) => {
                  setSelectedTextField(field);
                  setSelectedPhoto(false);
                  setSelectedBackground(false);
                  // One selection at a time: the text frame replaces an element
                  // selection, so two sets of handles never overlap.
                  setSelectedElementId(null);
                }}
                onPhotoFocus={() => {
                  setSelectedPhoto(true);
                  setSelectedTextField(null);
                  setSelectedBackground(false);
                  setSelectedElementId(null);
                }}
                onPhotoOffsetChange={(offset) =>
                  setDesign((current) => (current ? { ...current, photo_adjust: offset } : current))
                }
                onPhotoFrameChange={(frame) =>
                  setDesign((current) =>
                    current && current.photo
                      ? { ...current, photo: { ...current.photo, ...frame } }
                      : current,
                  )
                }
                onBackgroundPhotoDismiss={() => {
                  // The drag already recorded one history snapshot; this is the
                  // same action, so update without adding a second undo step.
                  setDesign((current) =>
                    current ? { ...current, photo_as_background: false } : current,
                  );
                  setSelectedBackground(false);
                  setSelectedPhoto(true);
                  setSelectedTextField(null);
                  setSelectedElementId(null);
                  toast.success('Photo removed from the background.');
                }}
                onPhotoDragStart={() => {
                  if (design) remember(design);
                }}
                onBackgroundFocus={() => {
                  setSelectedBackground(true);
                  setSelectedTextField(null);
                  setSelectedPhoto(false);
                  setSelectedElementId(null);
                }}
              />

              {!previewMode && (
                <ElementOverlay
                  elements={elements}
                  selectedId={selectedElementId}
                  lockAspect={lockAspect}
                  selectionInk={design.palette.ink}
                  selectionBg={design.palette.bg}
                  onSelect={(id) => {
                    setSelectedElementId(id);
                    if (id) {
                      setSelectedTextField(null);
                      setSelectedPhoto(false);
                      setSelectedBackground(false);
                    }
                  }}
                  onChange={(id, changes) => changeElement(id, changes, false)}
                  onInteractionStart={() => {
                    if (design) remember(design);
                  }}
                  onAction={(action, element) => {
                    if (action === 'duplicate') duplicateElement(element);
                    else if (action === 'delete') deleteElement(element.id);
                    else if (action === 'forward') changeLayer(element.id, 1);
                    else if (action === 'backward') changeLayer(element.id, -1);
                    else if (action === 'background') useElementAsBackground(element);
                    else if (action === 'lock') changeElement(element.id, { locked: !element.locked });
                    else if (action === 'rotate') {
                      // Keep the saved rotation inside the -180…180 range.
                      const next = (((element.rotation ?? 0) + 15 + 180) % 360) - 180;
                      changeElement(element.id, { rotation: Math.round(next) });
                    }
                  }}
                />
              )}
            </div>

            {!previewMode && selectedTextField && baseTextBoxes[selectedTextField] && (
              <BaseTextHandles
                field={selectedTextField}
                box={baseTextBoxes[selectedTextField]!}
                offset={design.text_offsets?.[selectedTextField] ?? { x: 0, y: 0 }}
                canvasWidth={baseCanvasWidth}
                zoom={zoom / 100}
                lockAspect={lockAspect}
                selectionInk={design.palette.ink}
                selectionBg={design.palette.bg}
                onDelete={() => hideTextField(selectedTextField)}
                deleteLabel={`Delete ${TEXT_FIELD_LABELS[selectedTextField]}`}
                onChange={(field, offset) =>
                  setTextOffset(field as InvitationTextField, offset)
                }
                onStart={() => {
                  if (design) remember(design);
                }}
              />
            )}

            {/* The uploaded photo keeps the same guide box as a picture layer,
                so its area is visible on the canvas before it is clicked. */}
            {!previewMode && !selectedPhoto && photoBox && (
              <div
                data-export-ignore="true"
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

            {!previewMode && selectedPhoto && photoBox && (
              <BaseTextHandles
                field="photo"
                box={photoBox}
                offset={design.photo_adjust ?? { x: 0, y: 0 }}
                canvasWidth={baseCanvasWidth}
                zoom={zoom / 100}
                lockAspect={lockAspect}
                selectionInk={design.palette.ink}
                selectionBg={design.palette.bg}
                onChange={(_, offset) =>
                  setDesign((current) => (current ? { ...current, photo_adjust: offset } : current))
                }
                onStart={() => {
                  if (design) remember(design);
                }}
              />
            )}
          </div>
        </div>

        <div className="mx-auto mt-3 grid max-w-[380px] gap-2 sm:grid-cols-3">
          <Button
            variant="secondary"
            onClick={() => void exportAs('html')}
            loading={exporting === 'html'}
            icon={<FileCode2 size={15} aria-hidden="true" />}
          >
            HTML
          </Button>
          <Button
            variant="secondary"
            onClick={() => void exportAs('png')}
            loading={exporting === 'png'}
            icon={<ImageDown size={15} aria-hidden="true" />}
          >
            PNG
          </Button>
          <Button
            onClick={() => void exportAs('pdf')}
            loading={exporting === 'pdf'}
            icon={<FileText size={15} aria-hidden="true" />}
          >
            PDF
          </Button>
        </div>

        <p className="rsvp-hint mt-2 flex items-center justify-center gap-1.5 text-center">
          <Download size={13} aria-hidden="true" className="shrink-0" />
          Downloads save to your browser&apos;s default folder.
        </p>
      </Card>

      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,360px)]">
        <div className="space-y-3">
          <Card compact>
            <CardHeader
              compact
              title="1. Choose a design"
              description="Ten quick-start layouts — picking one keeps your wording."
            />
            {currentCatalogItem && (
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-sm)] border border-line bg-surface p-2">
                <div className="min-w-0">
                  <Badge tone="mark">Catalog design</Badge>
                  <p className="mt-1 truncate text-sm font-semibold" title={currentCatalogItem.name}>
                    {currentCatalogItem.name}
                  </p>
                </div>
                <LinkButton
                  to={`/organizer/templates/catalog?type=${currentCatalogItem.eventType}`}
                  size="sm"
                  variant="ghost"
                >
                  View event type
                </LinkButton>
              </div>
            )}
            <ul className="grid grid-cols-2 gap-2 xl:grid-cols-3">
              {INVITATION_PRESETS.map((preset) => {
                const active = design.preset === preset.id;
                return (
                  <li key={preset.id}>
                    <button
                      type="button"
                      onClick={() => applyPreset(preset.id)}
                      aria-pressed={active}
                      className={`flex w-full items-center gap-2 rounded-[var(--radius-sm)] border p-2 text-left transition ${
                        active ? 'border-primary-strong bg-primary-tint' : 'border-line hover:bg-surface'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className="relative grid h-12 w-9 shrink-0 place-items-center overflow-hidden rounded-[6px] border border-line"
                        style={{ background: preset.palette.bg }}
                      >
                        <span
                          className="absolute inset-x-1.5 top-1.5 h-1 rounded"
                          style={{ background: preset.palette.accent }}
                        />
                        <span
                          className="mt-1 block h-1.5 w-6 rounded-sm opacity-80"
                          style={{ background: preset.palette.ink }}
                        />
                        <span
                          className="mt-1 block h-1 w-4 rounded-sm opacity-50"
                          style={{ background: preset.palette.muted }}
                        />
                      </span>
                      <span className="min-w-0">
                        <span className="flex items-center gap-1.5 text-sm font-semibold">
                          {preset.name}
                          {active && <Check size={14} aria-hidden="true" className="text-primary-strong" />}
                        </span>
                        <span className="rsvp-hint hidden sm:block">{preset.description}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
            <LinkButton
              to="/organizer/templates/catalog"
              variant="secondary"
              fullWidth
              className="mt-3"
              icon={<Sparkles size={15} aria-hidden="true" />}
            >
              Browse all {CATALOG_TEMPLATES.length} designs →
            </LinkButton>
          </Card>

          <Card compact>
            <CardHeader compact title="2. Make it yours" description="Colours, type and wording update live." />

            <div className="space-y-3">
              <div className="grid gap-2 sm:grid-cols-2">
                <OrientationToggle
                  value={design.orientation ?? 'portrait'}
                  onChange={(orientation) => patch({ orientation })}
                  hint="Portrait for print, landscape for banners and screens."
                />
                <PhotoEditor
                  photo={design.photo ?? null}
                  onChange={(photo) => (photo ? patch({ photo }) : removePhoto())}
                  photoAsBackground={Boolean(design.photo_as_background)}
                  onPhotoAsBackgroundChange={setPhotoAsBackground}
                />
              </div>

              <div>
                <div className="flex flex-wrap items-center justify-between gap-1">
                  <p className="rsvp-label mb-0">Palette</p>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={design.background_removed ? restoreBackground : removeBackground}
                    icon={
                      design.background_removed ? (
                        <RotateCcw size={14} aria-hidden="true" />
                      ) : (
                        <Trash2 size={14} aria-hidden="true" />
                      )
                    }
                  >
                    {design.background_removed ? 'Restore background' : 'Remove background'}
                  </Button>
                </div>
                <ul className="flex flex-wrap gap-2">
                  {PALETTE_SWATCHES.map((swatch) => {
                    const active = swatch.palette.bg === design.palette.bg;
                    return (
                      <li key={swatch.name}>
                        <button
                          type="button"
                          onClick={() => patchPalette(swatch.palette)}
                          aria-pressed={active}
                          title={swatch.name}
                          className={`flex items-center gap-2 rounded-full border py-1 pr-3 pl-1 text-xs font-semibold transition ${
                            active ? 'border-primary-strong' : 'border-line hover:border-muted'
                          }`}
                        >
                          <span
                            aria-hidden="true"
                            className="h-6 w-6 rounded-full border border-line"
                            style={{
                              background: `linear-gradient(135deg, ${swatch.palette.primary} 50%, ${swatch.palette.accent} 50%)`,
                            }}
                          />
                          {swatch.name}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {(
                  [
                    ['Background', 'bg'],
                    ['Text', 'ink'],
                    ['Primary', 'primary'],
                    ['Accent', 'accent'],
                  ] as const
                ).map(([label, key]) => (
                  <Field key={key} label={label}>
                    {(ids) => (
                      <input
                        {...ids}
                        type="color"
                        value={design.palette[key]}
                        onChange={(inputEvent) => {
                          const value = inputEvent.target.value;
                          // Picking a background colour also brings a removed
                          // background back, so the control never edits nothing.
                          if (key === 'bg' && design.background_removed) {
                            replaceDesign({
                              ...design,
                              background_removed: false,
                              palette: { ...design.palette, bg: value },
                            });
                          } else {
                            patchPalette({ [key]: value } as Partial<InvitationDesign['palette']>);
                          }
                        }}
                        className="rsvp-input h-10 p-1"
                      />
                    )}
                  </Field>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                <Field label="Typeface">
                  {(ids) => (
                    <TypefacePicker
                      {...ids}
                      value={design.font}
                      onChange={(font) => patch({ font })}
                    />
                  )}
                </Field>

                <Field label="Alignment">
                  {(ids) => (
                    <Select
                      {...ids}
                      value={design.align}
                      onChange={(inputEvent) =>
                        patch({ align: inputEvent.target.value as InvitationDesign['align'] })
                      }
                    >
                      <option value="center">Centered</option>
                      <option value="left">Left aligned</option>
                    </Select>
                  )}
                </Field>

                <Field label="Ornament">
                  {(ids) => (
                    <Select
                      {...ids}
                      value={design.ornament}
                      onChange={(inputEvent) =>
                        patch({ ornament: inputEvent.target.value as InvitationDesign['ornament'] })
                      }
                    >
                      <option value="frame">Double frame</option>
                      <option value="band">Edge bands</option>
                      <option value="dots">Soft circles</option>
                      <option value="line">Single line</option>
                      <option value="none">None</option>
                    </Select>
                  )}
                </Field>
              </div>

              <Field label="Eyebrow line">
                {(ids) => (
                  <Input
                    {...ids}
                    value={design.subtitle}
                    maxLength={160}
                    placeholder="You are invited"
                    onChange={(inputEvent) => setTextFieldValue('subtitle', inputEvent.target.value)}
                  />
                )}
              </Field>

              <Field label="Headline" required>
                {(ids) => (
                  <Input
                    {...ids}
                    value={design.headline}
                    maxLength={160}
                    onChange={(inputEvent) => setTextFieldValue('headline', inputEvent.target.value)}
                  />
                )}
              </Field>

              <Field label="Message" hint="Shared line under the date and venue.">
                {(ids) => (
                  <Textarea
                    {...ids}
                    rows={3}
                    value={design.message}
                    maxLength={800}
                    onChange={(inputEvent) => setTextFieldValue('message', inputEvent.target.value)}
                  />
                )}
              </Field>

              <Field label="Footer line">
                {(ids) => (
                  <Input
                    {...ids}
                    value={design.footer}
                    maxLength={240}
                    placeholder="We hope to see you there."
                    onChange={(inputEvent) => setTextFieldValue('footer', inputEvent.target.value)}
                  />
                )}
              </Field>

              <Field
                label="Date &amp; venue"
                hint="Leave blank to use the event's own date and venue again."
              >
                {(ids) => (
                  <Input
                    {...ids}
                    value={design.text_overrides?.meta ?? ''}
                    maxLength={300}
                    placeholder="Fri, Jun 12, 2027 · Garden Pavilion"
                    onChange={(inputEvent) => setTextFieldValue('meta', inputEvent.target.value)}
                  />
                )}
              </Field>

              <Field
                label="RSVP deadline"
                hint="Leave blank to use the event's RSVP deadline."
              >
                {(ids) => (
                  <Input
                    {...ids}
                    value={design.text_overrides?.deadline ?? ''}
                    maxLength={200}
                    placeholder="Kindly reply by Jun 1"
                    onChange={(inputEvent) =>
                      setTextFieldValue('deadline', inputEvent.target.value)
                    }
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
                      >
                        Restore {TEXT_FIELD_LABELS[field]}
                      </Button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </Card>

          {/* ── Freeform elements, assets and layers ──────────────── */}
          <Card compact>
            <CardHeader
              compact
              title="3. Elements & layers"
              description="Pictures, stickers, shapes and text — drag or resize them on the preview."
              actions={
                <Badge tone={elements.length ? 'success' : 'neutral'}>{elements.length}</Badge>
              }
            />

            <div className="flex flex-wrap gap-1.5">
              <Button
                size="sm"
                variant="secondary"
                onClick={addText}
                icon={<Type size={14} aria-hidden="true" />}
              >
                Text
              </Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => elementFileRef.current?.click()}
                loading={uploadingElement}
                icon={<ImagePlus size={14} aria-hidden="true" />}
              >
                Picture
              </Button>
              <input
                ref={elementFileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                aria-label="Upload a picture element"
                onChange={(inputEvent) => {
                  const file = inputEvent.target.files?.[0];
                  if (file) void uploadElementImage(file);
                  inputEvent.target.value = '';
                }}
              />
              {SHAPE_PRESETS.map((shape) => (
                <Button
                  key={shape}
                  size="sm"
                  variant="ghost"
                  onClick={() => addShape(shape)}
                >
                  {shape}
                </Button>
              ))}
            </div>

            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <Button
                size="sm"
                variant="ghost"
                onClick={copySelectedElement}
                disabled={!selectedElement}
                icon={<Copy size={14} aria-hidden="true" />}
              >
                Copy
              </Button>
              <Button size="sm" variant="ghost" onClick={pasteElement} disabled={!elementClipboard}>
                Paste
              </Button>
              <span className="rsvp-hint">Ctrl/⌘ + C then V — or ⌘D to duplicate.</span>
            </div>

            <div className="mt-3">
              <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                <p className="rsvp-label mb-0">Asset library · stickers</p>
                <Select
                  value={stickerSetId}
                  aria-label="Sticker set"
                  className="max-w-[13rem]"
                  onChange={(inputEvent) => setStickerSetId(inputEvent.target.value)}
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

            <div className="mt-4">
              <p className="rsvp-label">Layers</p>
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

            {selectedElement && !previewMode && (
              <div className="mt-4 space-y-3 rounded-[var(--radius-sm)] border border-line bg-bg p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="rsvp-label mb-0">Selected · {elementLabel(selectedElement)}</p>
                  <div className="flex items-center gap-1">
                    {selectedElement.type === 'image' && (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => useElementAsBackground(selectedElement)}
                        icon={<ImageIcon size={14} aria-hidden="true" />}
                      >
                        Use as background
                      </Button>
                    )}
                    <Button size="sm" variant="ghost" onClick={() => setSelectedElementId(null)}>
                      Deselect
                    </Button>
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
                          onChange={(inputEvent) =>
                            changeElement(selectedElement.id, { text: inputEvent.target.value })
                          }
                        />
                      )}
                    </Field>

                    {/* Quick style row, mirroring the toolbar guests expect. */}
                    <div className="flex flex-wrap items-center gap-1.5">
                      {(
                        [
                          ['bold', 'B', 'font-bold'],
                          ['italic', 'I', 'italic'],
                          ['underline', 'U', 'underline'],
                        ] as const
                      ).map(([key, label, style]) => {
                        const active =
                          key === 'bold'
                            ? (selectedElement.weight ?? 'normal') === 'bold'
                            : Boolean(selectedElement[key]);

                        return (
                          <button
                            key={key}
                            type="button"
                            aria-pressed={active}
                            aria-label={`Toggle ${key}`}
                            onClick={() =>
                              changeElement(
                                selectedElement.id,
                                key === 'bold'
                                  ? { weight: active ? 'normal' : 'bold' }
                                  : { [key]: !active },
                              )
                            }
                            className={`h-8 w-8 rounded-[var(--radius-sm)] border text-sm font-semibold transition ${
                              active
                                ? 'border-primary-strong bg-primary-tint'
                                : 'border-line hover:bg-surface'
                            } ${style}`}
                          >
                            {label}
                          </button>
                        );
                      })}
                      <span className="rsvp-hint">Bold, italic and underline</span>
                    </div>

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
                          <Input
                            {...ids}
                            type="number"
                            min={1}
                            max={40}
                            step={0.5}
                            value={selectedElement.font_size ?? 4}
                            onChange={(inputEvent) =>
                              changeElement(selectedElement.id, {
                                font_size: Number(inputEvent.target.value),
                              })
                            }
                          />
                        )}
                      </Field>
                      <p className="rsvp-hint sm:col-span-3">
                        Stretch a text layer with any of its eight handles — the type scales with the
                        box, like a picture. Copy/paste a layer with Ctrl/⌘ + C and V, or paste plain
                        text to drop in a new text layer.
                      </p>
                      <Field label="Colour">
                        {(ids) => (
                          <input
                            {...ids}
                            type="color"
                            value={selectedElement.color ?? design.palette.ink}
                            onChange={(inputEvent) =>
                              changeElement(selectedElement.id, { color: inputEvent.target.value })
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
                            onChange={(inputEvent) =>
                              changeElement(selectedElement.id, {
                                align: inputEvent.target.value as 'left' | 'center' | 'right',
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
                            onChange={(inputEvent) =>
                              changeElement(selectedElement.id, {
                                weight: inputEvent.target.value as 'normal' | 'bold',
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
                          <Input
                            {...ids}
                            type="number"
                            min={-2}
                            max={30}
                            step={0.5}
                            value={selectedElement.letter_spacing ?? 0}
                            onChange={(inputEvent) =>
                              changeElement(selectedElement.id, {
                                letter_spacing: Number(inputEvent.target.value),
                              })
                            }
                          />
                        )}
                      </Field>
                    </div>
                    <label className="flex items-center gap-2 text-sm font-medium">
                      <input
                        type="checkbox"
                        checked={selectedElement.italic ?? false}
                        onChange={(inputEvent) =>
                          changeElement(selectedElement.id, { italic: inputEvent.target.checked })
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
                          onChange={(inputEvent) =>
                            changeElement(selectedElement.id, { sticker: inputEvent.target.value })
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
                          onChange={(inputEvent) =>
                            changeElement(selectedElement.id, { color: inputEvent.target.value })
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
                          onChange={(inputEvent) =>
                            changeElement(selectedElement.id, {
                              shape: inputEvent.target.value as InvitationElement['shape'],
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
                          onChange={(inputEvent) =>
                            changeElement(selectedElement.id, { fill: inputEvent.target.value })
                          }
                          className="rsvp-input h-10 p-1"
                        />
                      )}
                    </Field>
                  </div>
                )}

                {selectedElement.type === 'image' && (
                  <>
                    <Field
                      label="Image fit"
                      hint="Stretch fills the box in every direction; cover crops instead."
                    >
                      {(ids) => (
                        <Select
                          {...ids}
                          value={selectedElement.image_fit ?? 'cover'}
                          onChange={(inputEvent) =>
                            changeElement(selectedElement.id, {
                              image_fit: inputEvent.target.value as InvitationElement['image_fit'],
                            })
                          }
                        >
                          <option value="cover">Cover — crop, keep proportions</option>
                          <option value="contain">Contain — fit inside the box</option>
                          <option value="fill">Stretch — fill the box</option>
                        </Select>
                      )}
                    </Field>
                    <p className="rsvp-hint">
                      Drag any side handle to stretch height or width on its own, or a corner with
                      Lock ratio off. Replace a picture by deleting this layer and uploading
                      another one.
                    </p>
                  </>
                )}

                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {(['x', 'y', 'w', 'h'] as const).map((key) => (
                    <Field key={key} label={key.toUpperCase()}> 
                      {(ids) => (
                        <Input
                          {...ids}
                          type="number"
                          min={key === 'w' || key === 'h' ? 1 : -25}
                          max={key === 'w' || key === 'h' ? 150 : 125}
                          value={Math.round(selectedElement[key])}
                          onChange={(inputEvent) =>
                            changeElement(selectedElement.id, {
                              [key]: Number(inputEvent.target.value),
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
                      <Input
                        {...ids}
                        type="number"
                        min={-180}
                        max={180}
                        value={selectedElement.rotation ?? 0}
                        onChange={(inputEvent) =>
                          changeElement(selectedElement.id, {
                            rotation: Number(inputEvent.target.value),
                          })
                        }
                      />
                    )}
                  </Field>
                  <Field label="Opacity">
                    {(ids) => (
                      <input
                        {...ids}
                        type="range"
                        min={0}
                        max={1}
                        step={0.05}
                        value={selectedElement.opacity ?? 1}
                        onChange={(inputEvent) =>
                          changeElement(selectedElement.id, {
                            opacity: Number(inputEvent.target.value),
                          })
                        }
                        className="w-full"
                      />
                    )}
                  </Field>
                </div>
              </div>
            )}
          </Card>
        </div>

        <div className="space-y-3">
          {isTemplateMode ? (
            <Card compact>
              <CardHeader
                compact
                title={savedTemplateId ? 'Save changes' : 'Save this template'}
                description={
                  savedTemplateId
                    ? 'Update this saved template with your latest photo, orientation and wording, or apply it straight to an event.'
                    : 'Keep the design — with its photo and orientation — in your library, or apply it straight to an event.'
                }
                actions={<Sparkles size={16} aria-hidden="true" className="text-gold" />}
              />

              <div className="space-y-3">
                <Field label="Template name" required>
                  {(ids) => (
                    <Input
                      {...ids}
                      value={templateName}
                      maxLength={120}
                      placeholder={`${starterLabel(design.preset)} design`}
                      onChange={(inputEvent) => setTemplateName(inputEvent.target.value)}
                    />
                  )}
                </Field>

                <Button
                  className="w-full"
                  onClick={() => saveLibraryMutation.mutate()}
                  loading={saveLibraryMutation.isPending}
                  disabled={templateName.trim().length < 2}
                  icon={<Save size={16} aria-hidden="true" />}
                >
                  {savedTemplateId ? 'Save changes' : 'Save to my templates'}
                </Button>

                <Button
                  variant="secondary"
                  className="w-full"
                  onClick={() => setApplyOpen(true)}
                  disabled={!eventsQuery.data?.items.length}
                >
                  Apply to an event
                </Button>
              </div>
            </Card>
          ) : (
            <Card compact>
              <CardHeader
                compact
                title="Why save & apply?"
                description="Saving stores this as an organizer template and attaches it to the event, so the guest invitation uses it immediately."
                actions={<Sparkles size={16} aria-hidden="true" className="text-gold" />}
              />
              <p className="rsvp-hint">
                Downloading is optional — export a PNG, PDF or HTML file to print or share even before
                the invitation is sent.
              </p>
            </Card>
          )}
        </div>
      </div>

      <Modal
        open={applyOpen}
        onClose={() => setApplyOpen(false)}
        title="Apply this design to an event"
        description="The event's guest invitation will use this design immediately."
        footer={
          <>
            <Button variant="secondary" onClick={() => setApplyOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => applyMutation.mutate()}
              loading={applyMutation.isPending}
              disabled={!applyEventId}
            >
              Apply design
            </Button>
          </>
        }
      >
        {eventsQuery.isLoading ? (
          <Skeleton className="h-10" />
        ) : eventsQuery.data?.items.length ? (
          <Field label="Event" required>
            {(ids) => (
              <Select
                {...ids}
                value={applyEventId}
                onChange={(inputEvent) => setApplyEventId(inputEvent.target.value)}
              >
                {eventsQuery.data?.items.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.title}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        ) : (
          <p className="rsvp-hint">
            You have no events yet. Create an event first to apply this design.
          </p>
        )}
      </Modal>
    </>
  );
}

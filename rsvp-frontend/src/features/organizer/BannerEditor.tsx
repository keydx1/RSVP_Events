import { useEffect, useRef, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Eye,
  ImagePlus,
  Lock,
  Redo2,
  RotateCcw,
  Trash2,
  Type,
  Undo2,
  Unlock,
  Upload,
} from 'lucide-react';
import { Card, CardHeader } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { EventBanner, bannerFromEvent } from '@/features/invitation/EventBanner';
import { ElementOverlay, type ElementAction } from '@/features/invitation/ElementOverlay';
import { FONT_PAIRINGS } from '@/features/invitation/fonts';
import { STICKER_SETS, stickersForSet } from '@/features/invitation/stickers';
import { saveEventBanner } from '@/api/organizer';
import { toApiError } from '@/api/client';
import { toast } from '@/stores/toastStore';
import { cn } from '@/components/ui/cn';
import type { BannerConfig, Event, InvitationElement, InvitationFont } from '@/types/models';

const DEFAULT_COLORS = {
  bg: '#0B1F33',
  ink: '#F7F3E8',
  primary: '#C8A96A',
  accent: '#7FB7A3',
};

const SHAPES = [
  ['rectangle', 'Rectangle'],
  ['circle', 'Circle'],
  ['line', 'Line'],
  ['frame', 'Frame'],
] as const;

type LayerHistory = { past: InvitationElement[][]; future: InvitationElement[][] };

/**
 * Banner customisation in the theme editor.
 *
 * It is the same editing model as the template designer: the copy, stickers and
 * shapes are freeform layers that can be dragged, stretched, rotated, locked
 * and reordered on the live preview, with undo/redo and a layers panel. Every
 * control updates the preview instantly and nothing is written until the
 * organizer saves, so an abandoned experiment never changes the public link.
 * The image is cropped by focal point + zoom rather than stretched, which keeps
 * the composition intact on both desktop and mobile.
 */
export function BannerEditor({ event, onSaved }: { event: Event; onSaved: () => void }) {
  const initial = bannerFromEvent(event);
  const fileRef = useRef<HTMLInputElement>(null);

  const [title, setTitle] = useState(initial.title ?? event.title);
  const [subtitle, setSubtitle] = useState(initial.subtitle ?? '');
  const [font, setFont] = useState<InvitationFont>(initial.font ?? 'display');
  const [align, setAlign] = useState<'left' | 'center' | 'right'>(initial.align ?? 'center');
  const [colors, setColors] = useState({ ...DEFAULT_COLORS, ...(initial.colors ?? {}) });
  const [focusX, setFocusX] = useState(initial.focus_x ?? 50);
  const [focusY, setFocusY] = useState(initial.focus_y ?? 50);
  const [zoom, setZoom] = useState(initial.zoom ?? 1);
  const [height, setHeight] = useState(initial.height ?? 320);
  const [overlay, setOverlay] = useState(initial.overlay ?? 0.35);
  const [showOverlay, setShowOverlay] = useState(initial.show_overlay !== false);
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [removeImage, setRemoveImage] = useState(false);

  const [elements, setElements] = useState<InvitationElement[]>(initial.elements ?? []);
  const elementsRef = useRef(elements);
  const [history, setHistory] = useState<LayerHistory>({ past: [], future: [] });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [previewMode, setPreviewMode] = useState(false);
  const [lockAspect, setLockAspect] = useState(true);
  const [stickerSetId, setStickerSetId] = useState('general');

  useEffect(() => {
    elementsRef.current = elements;
  }, [elements]);

  const selected = elements.find((element) => element.id === selectedId) ?? null;

  const preview: BannerConfig = {
    ...initial,
    title,
    subtitle,
    font,
    align,
    colors,
    focus_x: focusX,
    focus_y: focusY,
    zoom,
    height,
    overlay,
    show_overlay: showOverlay,
    elements,
    ...(previewUrl ? { url: previewUrl, path: undefined } : {}),
    ...(removeImage ? { url: undefined, path: undefined } : {}),
  };

  /* ── Layer history ───────────────────────────────────────────────── */

  function apply(next: InvitationElement[], snapshot = true) {
    if (snapshot) {
      setHistory((current) => ({
        past: [...current.past.slice(-49), elementsRef.current],
        future: [],
      }));
    }
    elementsRef.current = next;
    setElements(next);
  }

  function undo() {
    if (!history.past.length) return;

    const previous = history.past[history.past.length - 1];
    setHistory({
      past: history.past.slice(0, -1),
      future: [elementsRef.current, ...history.future].slice(0, 50),
    });
    elementsRef.current = previous;
    setElements(previous);
    setSelectedId(null);
  }

  function redo() {
    if (!history.future.length) return;

    const next = history.future[0];
    setHistory({
      past: [...history.past.slice(-49), elementsRef.current],
      future: history.future.slice(1),
    });
    elementsRef.current = next;
    setElements(next);
    setSelectedId(null);
  }

  /* ── Layer operations ────────────────────────────────────────────── */

  function newId(prefix: string) {
    return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  }

  function nextZ() {
    return Math.max(1, ...elementsRef.current.map((element) => element.z ?? 1)) + 1;
  }

  function addElement(element: InvitationElement) {
    apply([...elementsRef.current, element]);
    setSelectedId(element.id);
  }

  function addText() {
    addElement({
      id: newId('text'),
      type: 'text',
      x: 10,
      y: 38,
      w: 80,
      h: 18,
      text: 'Your text',
      font,
      font_size: 5,
      color: colors.ink,
      align: 'center',
      weight: 'normal',
      z: nextZ(),
    });
  }

  function addSticker(sticker: string) {
    addElement({
      id: newId('sticker'),
      type: 'sticker',
      x: 42,
      y: 70,
      w: 14,
      h: 14,
      sticker,
      color: colors.primary,
      z: nextZ(),
    });
  }

  function addShape(shape: InvitationElement['shape']) {
    addElement({
      id: newId('shape'),
      type: 'shape',
      x: 10,
      y: 12,
      w: shape === 'line' ? 80 : 30,
      h: shape === 'line' ? 1.2 : 20,
      shape,
      fill: colors.primary,
      radius: shape === 'circle' ? 50 : 0,
      border_width: shape === 'frame' ? 0.4 : 0,
      z: nextZ(),
    });
  }

  function updateElement(id: string, changes: Partial<InvitationElement>, snapshot = false) {
    apply(
      elementsRef.current.map((element) => (element.id === id ? { ...element, ...changes } : element)),
      snapshot,
    );
  }

  function removeElement(id: string) {
    apply(elementsRef.current.filter((element) => element.id !== id));
    if (selectedId === id) setSelectedId(null);
  }

  function duplicateElement(element: InvitationElement) {
    const clone: InvitationElement = {
      ...element,
      id: newId(element.type),
      x: Math.min(120, element.x + 3),
      y: Math.min(120, element.y + 3),
      z: nextZ(),
      locked: false,
    };
    apply([...elementsRef.current, clone]);
    setSelectedId(clone.id);
  }

  /** Swap a layer with its neighbour, normalising z so equal values still move. */
  function changeLayer(id: string, direction: 1 | -1) {
    const ordered = [...elementsRef.current]
      .sort((a, b) => (a.z ?? 1) - (b.z ?? 1))
      .map((element, index) => ({ ...element, z: index + 1 }));

    const index = ordered.findIndex((element) => element.id === id);
    const swapWith = index + direction;

    if (index < 0 || swapWith < 0 || swapWith >= ordered.length) return;

    [ordered[index], ordered[swapWith]] = [ordered[swapWith], ordered[index]];
    apply(ordered.map((element, position) => ({ ...element, z: position + 1 })));
  }

  function handleAction(action: ElementAction, element: InvitationElement) {
    if (action === 'duplicate') duplicateElement(element);
    else if (action === 'delete') removeElement(element.id);
    else if (action === 'forward') changeLayer(element.id, 1);
    else if (action === 'backward') changeLayer(element.id, -1);
    else if (action === 'lock') updateElement(element.id, { locked: !element.locked });
    else if (action === 'rotate') {
      const next = (((element.rotation ?? 0) + 15 + 180) % 360) - 180;
      updateElement(element.id, { rotation: Math.round(next) });
    }
  }

  function elementLabel(element: InvitationElement): string {
    if (element.type === 'text') return element.text?.trim().slice(0, 24) || 'Text';
    if (element.type === 'sticker') return `Sticker ${element.sticker ?? ''}`.trim();
    return `${element.shape ?? 'rectangle'}`;
  }

  // Ctrl/⌘ + Z undoes, Shift adds redo, Delete removes the selected layer —
  // the same shortcuts the template designer uses. They are ignored while a
  // field has focus, so typing a "z" never rewrites the layout.
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      if (target?.closest('input, textarea, select, [contenteditable="true"]')) return;

      const mod = event.metaKey || event.ctrlKey;

      if (mod && event.key.toLowerCase() === 'z') {
        event.preventDefault();
        if (event.shiftKey) redo();
        else undo();
        return;
      }

      if (mod && event.key.toLowerCase() === 'y') {
        event.preventDefault();
        redo();
        return;
      }

      if ((event.key === 'Delete' || event.key === 'Backspace') && selectedId) {
        event.preventDefault();
        removeElement(selectedId);
      }
    }

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  /* ── Image handling ──────────────────────────────────────────────── */

  const saveMutation = useMutation({
    mutationFn: () =>
      saveEventBanner(event.id, {
        image: file,
        remove_image: removeImage,
        title,
        subtitle,
        font,
        align,
        colors,
        focus_x: focusX,
        focus_y: focusY,
        zoom,
        height,
        overlay,
        show_overlay: showOverlay,
        elements,
      }),
    onSuccess: () => {
      toast.success('Banner saved. The public invitation link now uses it.');
      setFile(null);
      setRemoveImage(false);
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
      if (fileRef.current) fileRef.current.value = '';
      onSaved();
    },
    onError: (caught) => toast.error(toApiError(caught).message),
  });

  function pickFile(next: File | null) {
    if (previewUrl) URL.revokeObjectURL(previewUrl);

    if (!next) {
      setFile(null);
      setPreviewUrl(null);
      return;
    }

    setFile(next);
    setRemoveImage(false);
    setPreviewUrl(URL.createObjectURL(next));
  }

  function clearImage() {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    setFile(null);
    setRemoveImage(true);
    if (fileRef.current) fileRef.current.value = '';
  }

  function resetFraming() {
    setFocusX(50);
    setFocusY(50);
    setZoom(1);
    setHeight(320);
    setOverlay(0.35);
    setShowOverlay(true);
  }

  function resetBanner() {
    setTitle(event.title);
    setSubtitle('');
    setFont('display');
    setAlign('center');
    setColors({ ...DEFAULT_COLORS });
    resetFraming();
    apply([]);
    setSelectedId(null);
    setPreviewMode(false);
  }

  const hasImage = Boolean(previewUrl || (!removeImage && (initial.url || initial.path)));

  return (
    <Card>
      <CardHeader
        title="Event banner"
        description="The image and copy at the top of the public invitation link. Drag, stretch or rotate any layer — changes appear live."
        actions={<Badge tone={hasImage ? 'success' : 'neutral'}>{hasImage ? 'Image set' : 'No image'}</Badge>}
      />

      {/* ── Editing toolbar ─────────────────────────────────────────── */}
      <div className="mb-3 flex flex-wrap items-center gap-1.5 rounded-[var(--radius-sm)] border border-line bg-bg p-1.5">
        <Button
          size="sm"
          variant="ghost"
          onClick={undo}
          disabled={!history.past.length}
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
          disabled={!history.future.length}
          aria-label="Redo last change"
          title="Redo (Ctrl/⌘ + Shift + Z)"
          icon={<Redo2 size={14} aria-hidden="true" />}
        >
          Redo
        </Button>
        <span className="mx-0.5 h-5 w-px bg-line" aria-hidden="true" />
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
          onClick={resetBanner}
          icon={<RotateCcw size={14} aria-hidden="true" />}
        >
          Reset banner
        </Button>
        <Badge tone={elements.length ? 'success' : 'neutral'} className="ml-auto">
          {elements.length} layer{elements.length === 1 ? '' : 's'}
        </Badge>
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,340px)] lg:items-start">
        <div className="space-y-4">
          <div className="w-full overflow-hidden rounded-[16px] border border-line bg-bg p-2">
            <div className="relative">
              <EventBanner banner={preview} />
              {!previewMode && (
                <ElementOverlay
                  elements={elements}
                  selectedId={selectedId}
                  lockAspect={lockAspect}
                  onSelect={setSelectedId}
                  onChange={(id, changes) => updateElement(id, changes)}
                  onInteractionStart={() => apply(elementsRef.current, true)}
                  onAction={handleAction}
                  selectionInk="var(--primary-strong)"
                  selectionBg="var(--bg-alt)"
                />
              )}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Banner image" hint="JPG, PNG or WebP up to 8 MB.">
              {(ids) => (
                <div className="flex items-center gap-2">
                  <label
                    htmlFor={ids.id}
                    className="inline-flex cursor-pointer items-center gap-2 rounded-[var(--radius-sm)] border border-line px-3 py-2 text-sm font-semibold hover:bg-surface"
                  >
                    <ImagePlus size={15} aria-hidden="true" />
                    {hasImage ? 'Replace' : 'Upload'}
                  </label>
                  <input
                    id={ids.id}
                    ref={fileRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="sr-only"
                    aria-describedby={ids['aria-describedby']}
                    onChange={(inputEvent) => pickFile(inputEvent.target.files?.[0] ?? null)}
                  />
                  {hasImage && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={clearImage}
                      icon={<Trash2 size={14} aria-hidden="true" />}
                    >
                      Remove
                    </Button>
                  )}
                </div>
              )}
            </Field>

            <Field label="Banner height" hint="160–640px; shrinks on small screens.">
              {(ids) => (
                <input
                  {...ids}
                  type="range"
                  min={160}
                  max={640}
                  step={10}
                  value={height}
                  onChange={(inputEvent) => setHeight(Number(inputEvent.target.value))}
                  className="w-full"
                />
              )}
            </Field>

            <Field label="Focal point (horizontal)">
              {(ids) => (
                <input
                  {...ids}
                  type="range"
                  min={0}
                  max={100}
                  value={focusX}
                  onChange={(inputEvent) => setFocusX(Number(inputEvent.target.value))}
                  className="w-full"
                />
              )}
            </Field>
            <Field label="Focal point (vertical)">
              {(ids) => (
                <input
                  {...ids}
                  type="range"
                  min={0}
                  max={100}
                  value={focusY}
                  onChange={(inputEvent) => setFocusY(Number(inputEvent.target.value))}
                  className="w-full"
                />
              )}
            </Field>
            <Field label="Zoom" hint="1× = fitted, 3× = close crop.">
              {(ids) => (
                <input
                  {...ids}
                  type="range"
                  min={1}
                  max={3}
                  step={0.05}
                  value={zoom}
                  onChange={(inputEvent) => setZoom(Number(inputEvent.target.value))}
                  className="w-full"
                />
              )}
            </Field>
            <Field label="Overlay tint">
              {(ids) => (
                <div className="flex items-center gap-2">
                  <input
                    {...ids}
                    type="range"
                    min={0}
                    max={0.85}
                    step={0.05}
                    value={overlay}
                    onChange={(inputEvent) => setOverlay(Number(inputEvent.target.value))}
                    className="w-full"
                    disabled={!showOverlay}
                  />
                  <label className="flex shrink-0 items-center gap-1.5 text-xs font-semibold">
                    <input
                      type="checkbox"
                      checked={showOverlay}
                      onChange={(inputEvent) => setShowOverlay(inputEvent.target.checked)}
                    />
                    On
                  </label>
                </div>
              )}
            </Field>
          </div>

          <Button
            variant="secondary"
            size="sm"
            onClick={resetFraming}
            icon={<RotateCcw size={14} aria-hidden="true" />}
          >
            Reset framing
          </Button>
        </div>

        <div className="space-y-4">
          <Field label="Title">
            {(ids) => (
              <Input
                {...ids}
                value={title}
                maxLength={160}
                placeholder={event.title}
                onChange={(inputEvent) => setTitle(inputEvent.target.value)}
              />
            )}
          </Field>

          <Field label="Subtitle">
            {(ids) => (
              <Input
                {...ids}
                value={subtitle}
                maxLength={220}
                placeholder="You are invited"
                onChange={(inputEvent) => setSubtitle(inputEvent.target.value)}
              />
            )}
          </Field>

          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Font">
              {(ids) => (
                <Select
                  {...ids}
                  value={font}
                  onChange={(inputEvent) => setFont(inputEvent.target.value as InvitationFont)}
                >
                  {FONT_PAIRINGS.map((pairing) => (
                    <option key={pairing.id} value={pairing.id} style={{ fontFamily: pairing.display }}>
                      {pairing.name}
                    </option>
                  ))}
                </Select>
              )}
            </Field>

            <Field label="Alignment">
              {(ids) => (
                <Select
                  {...ids}
                  value={align}
                  onChange={(inputEvent) =>
                    setAlign(inputEvent.target.value as 'left' | 'center' | 'right')
                  }
                >
                  <option value="left">Left</option>
                  <option value="center">Center</option>
                  <option value="right">Right</option>
                </Select>
              )}
            </Field>
          </div>

          <div className="grid grid-cols-2 gap-3">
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
                    value={colors[key]}
                    onChange={(inputEvent) =>
                      setColors({ ...colors, [key]: inputEvent.target.value })
                    }
                    className="rsvp-input h-10 p-1"
                  />
                )}
              </Field>
            ))}
          </div>

          <Button
            className="w-full"
            onClick={() => saveMutation.mutate()}
            loading={saveMutation.isPending}
            icon={<Upload size={15} aria-hidden="true" />}
          >
            Save banner
          </Button>
          <p className="rsvp-hint">
            Saving updates the banner on the event&apos;s public invitation link immediately.
          </p>
        </div>
      </div>

      {/* ── Layers ─────────────────────────────────────────────────── */}
      <div className="mt-5 border-t border-line pt-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-lg font-bold">Elements &amp; layers</h3>
            <p className="rsvp-hint mt-0.5">
              Text, stickers and shapes — click one on the preview, then drag, stretch or rotate it.
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <Button size="sm" variant="secondary" onClick={addText} icon={<Type size={14} aria-hidden="true" />}>
              Text
            </Button>
            {SHAPES.map(([shape, label]) => (
              <Button key={shape} size="sm" variant="ghost" onClick={() => addShape(shape)}>
                {label}
              </Button>
            ))}
          </div>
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

        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <div>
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
                      className={cn(
                        'flex items-center justify-between gap-2 rounded-[var(--radius-sm)] border p-2',
                        selectedId === element.id ? 'border-primary-strong bg-primary-tint' : 'border-line',
                      )}
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedId(element.id)}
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
                          onClick={() => updateElement(element.id, { locked: !element.locked })}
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
                          onClick={() => removeElement(element.id)}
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

          <div>
            <p className="rsvp-label">Selected layer</p>
            {!selected ? (
              <p className="rsvp-hint">
                Select a layer on the preview or in the list to edit its text, colour and position.
              </p>
            ) : (
              <div className="space-y-3 rounded-[var(--radius-sm)] border border-line bg-bg p-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold">{elementLabel(selected)}</p>
                  <Button size="sm" variant="ghost" onClick={() => setSelectedId(null)}>
                    Deselect
                  </Button>
                </div>

                {selected.type === 'text' && (
                  <>
                    <Field label="Text">
                      {(ids) => (
                        <Textarea
                          {...ids}
                          rows={2}
                          value={selected.text ?? ''}
                          onChange={(inputEvent) =>
                            updateElement(selected.id, { text: inputEvent.target.value })
                          }
                        />
                      )}
                    </Field>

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
                            ? (selected.weight ?? 'normal') === 'bold'
                            : Boolean(selected[key]);

                        return (
                          <button
                            key={key}
                            type="button"
                            aria-pressed={active}
                            aria-label={`Toggle ${key}`}
                            onClick={() =>
                              updateElement(
                                selected.id,
                                key === 'bold'
                                  ? { weight: active ? 'normal' : 'bold' }
                                  : { [key]: !active },
                              )
                            }
                            className={cn(
                              'h-8 w-8 rounded-[var(--radius-sm)] border text-sm font-semibold transition',
                              active
                                ? 'border-primary-strong bg-primary-tint'
                                : 'border-line hover:bg-surface',
                              style,
                            )}
                          >
                            {label}
                          </button>
                        );
                      })}
                      <span className="rsvp-hint">Bold, italic and underline</span>
                    </div>

                    <div className="grid gap-2 sm:grid-cols-2">
                      <Field label="Font">
                        {(ids) => (
                          <Select
                            {...ids}
                            value={selected.font ?? font}
                            onChange={(inputEvent) =>
                              updateElement(selected.id, {
                                font: inputEvent.target.value as InvitationFont,
                              })
                            }
                          >
                            {FONT_PAIRINGS.map((pairing) => (
                              <option key={pairing.id} value={pairing.id}>
                                {pairing.name}
                              </option>
                            ))}
                          </Select>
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
                            value={selected.font_size ?? 4}
                            onChange={(inputEvent) =>
                              updateElement(selected.id, {
                                font_size: Number(inputEvent.target.value),
                              })
                            }
                          />
                        )}
                      </Field>
                      <Field label="Colour">
                        {(ids) => (
                          <input
                            {...ids}
                            type="color"
                            value={selected.color ?? colors.ink}
                            onChange={(inputEvent) =>
                              updateElement(selected.id, { color: inputEvent.target.value })
                            }
                            className="rsvp-input h-10 p-1"
                          />
                        )}
                      </Field>
                      <Field label="Align">
                        {(ids) => (
                          <Select
                            {...ids}
                            value={selected.align ?? 'center'}
                            onChange={(inputEvent) =>
                              updateElement(selected.id, {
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
                      <Field label="Spacing">
                        {(ids) => (
                          <Input
                            {...ids}
                            type="number"
                            min={-2}
                            max={30}
                            step={0.5}
                            value={selected.letter_spacing ?? 0}
                            onChange={(inputEvent) =>
                              updateElement(selected.id, {
                                letter_spacing: Number(inputEvent.target.value),
                              })
                            }
                          />
                        )}
                      </Field>
                    </div>
                  </>
                )}

                {selected.type === 'sticker' && (
                  <div className="grid gap-2 sm:grid-cols-2">
                    <Field label="Character" hint="Any emoji or symbol works.">
                      {(ids) => (
                        <Input
                          {...ids}
                          value={selected.sticker ?? ''}
                          maxLength={8}
                          onChange={(inputEvent) =>
                            updateElement(selected.id, { sticker: inputEvent.target.value })
                          }
                        />
                      )}
                    </Field>
                    <Field label="Colour">
                      {(ids) => (
                        <input
                          {...ids}
                          type="color"
                          value={selected.color ?? colors.primary}
                          onChange={(inputEvent) =>
                            updateElement(selected.id, { color: inputEvent.target.value })
                          }
                          className="rsvp-input h-10 p-1"
                        />
                      )}
                    </Field>
                  </div>
                )}

                {selected.type === 'shape' && (
                  <div className="grid gap-2 sm:grid-cols-2">
                    <Field label="Shape">
                      {(ids) => (
                        <Select
                          {...ids}
                          value={selected.shape ?? 'rectangle'}
                          onChange={(inputEvent) =>
                            updateElement(selected.id, {
                              shape: inputEvent.target.value as InvitationElement['shape'],
                            })
                          }
                        >
                          {SHAPES.map(([shape, label]) => (
                            <option key={shape} value={shape}>
                              {label}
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
                          value={selected.fill ?? colors.primary}
                          onChange={(inputEvent) =>
                            updateElement(selected.id, { fill: inputEvent.target.value })
                          }
                          className="rsvp-input h-10 p-1"
                        />
                      )}
                    </Field>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {(['x', 'y', 'w', 'h'] as const).map((key) => (
                    <Field key={key} label={key.toUpperCase()}>
                      {(ids) => (
                        <Input
                          {...ids}
                          type="number"
                          step={1}
                          value={selected[key] ?? 0}
                          onChange={(inputEvent) =>
                            updateElement(selected.id, { [key]: Number(inputEvent.target.value) })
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
                        step={1}
                        value={selected.rotation ?? 0}
                        onChange={(inputEvent) =>
                          updateElement(selected.id, { rotation: Number(inputEvent.target.value) })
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
                        value={selected.opacity ?? 1}
                        onChange={(inputEvent) =>
                          updateElement(selected.id, { opacity: Number(inputEvent.target.value) })
                        }
                        className="w-full"
                      />
                    )}
                  </Field>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </Card>
  );
}

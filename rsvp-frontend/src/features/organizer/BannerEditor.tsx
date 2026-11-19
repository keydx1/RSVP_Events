import { useRef, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { ImagePlus, RotateCcw, Trash2, Upload } from 'lucide-react';
import { Card, CardHeader } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { EventBanner, bannerFromEvent } from '@/features/invitation/EventBanner';
import { FONT_PAIRINGS } from '@/features/invitation/fonts';
import { saveEventBanner } from '@/api/organizer';
import { toApiError } from '@/api/client';
import { toast } from '@/stores/toastStore';
import type { BannerConfig, Event, InvitationFont } from '@/types/models';

const DEFAULT_COLORS = {
  bg: '#0B1F33',
  ink: '#F7F3E8',
  primary: '#C8A96A',
  accent: '#7FB7A3',
};

/**
 * Banner customisation in the theme editor.
 *
 * Every control updates the preview instantly; nothing is written until the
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
    ...(previewUrl ? { url: previewUrl, path: undefined } : {}),
    ...(removeImage ? { url: undefined, path: undefined } : {}),
  };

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

  const hasImage = Boolean(previewUrl || (!removeImage && (initial.url || initial.path)));

  return (
    <Card>
      <CardHeader
        title="Event banner"
        description="The image and title at the top of the public invitation link. Changes appear live in the preview."
        actions={<Badge tone={hasImage ? 'success' : 'neutral'}>{hasImage ? 'Image set' : 'No image'}</Badge>}
      />

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,330px)] lg:items-start">
        <div className="space-y-4">
          <div className="w-full overflow-hidden rounded-[16px] border border-line bg-bg p-2">
            <EventBanner banner={preview} />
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
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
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
    </Card>
  );
}

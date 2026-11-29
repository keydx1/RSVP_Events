import { useRef, useState } from 'react';
import { Frame, Image as ImageIcon, ImagePlus, RefreshCw, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { Select } from '@/components/ui/Select';
import { uploadTemplatePhoto } from '@/api/organizer';
import { toApiError } from '@/api/client';
import { toast } from '@/stores/toastStore';
import type { InvitationPhoto } from '@/types/models';

/** Default framing for a freshly uploaded photo: centre, full-bleed, no zoom. */
export function defaultPhotoFraming(upload: { path: string; url: string }): InvitationPhoto {
  return {
    path: upload.path,
    url: upload.url,
    fit: 'cover',
    position_x: 50,
    position_y: 50,
    zoom: 1,
  };
}

/**
 * Photo controls for the invitation canvas.
 *
 * The image is never stretched: `cover` crops around the chosen focal point,
 * `contain` shows the whole photo, and zoom scales from that same point. The
 * photo lives in the design JSON, so saving the template persists the path and
 * every framing value.
 */
export function PhotoEditor({
  photo,
  onChange,
  photoAsBackground = false,
  onPhotoAsBackgroundChange,
  iconOnly = false,
}: {
  photo: InvitationPhoto | null;
  onChange: (photo: InvitationPhoto | null) => void;
  photoAsBackground?: boolean;
  onPhotoAsBackgroundChange?: (value: boolean) => void;
  /** Show the icon alone; the label becomes a tooltip and screen-reader text. */
  iconOnly?: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleFile(file: File | null) {
    if (!file) return;
    setError(null);
    setUploading(true);

    try {
      const uploaded = await uploadTemplatePhoto(file);
      const framing = defaultPhotoFraming(uploaded);
      // Keep the framing the organizer already chose when replacing a photo.
      onChange(
        photo
          ? { ...framing, fit: photo.fit, position_x: photo.position_x, position_y: photo.position_y, zoom: photo.zoom, opacity: photo.opacity }
          : framing,
      );
      toast.success('Photo added to the invitation.');
    } catch (caught) {
      const apiError = toApiError(caught);
      setError(apiError.errors.photo?.[0] ?? apiError.message);
    } finally {
      setUploading(false);
    }
  }

  function patch(next: Partial<InvitationPhoto>) {
    if (photo) onChange({ ...photo, ...next });
  }

  return (
    <div className="rounded-[var(--radius-sm)] border border-line p-3">
      <div className="flex items-center justify-between gap-2">
        <span
          className="rsvp-label mb-0 flex items-center gap-1.5"
          title={iconOnly ? 'Photo' : undefined}
        >
          <ImageIcon
            size={iconOnly ? 16 : 13}
            aria-hidden="true"
            className={`shrink-0 ${iconOnly ? 'text-ink' : 'text-muted'}`}
          />
          {iconOnly ? <span className="sr-only">Photo</span> : 'Photo'}
        </span>
        {photo && (
          <span className="flex gap-1">
            <Button
              size="sm"
              variant="ghost"
              onClick={() => inputRef.current?.click()}
              loading={uploading}
              aria-label="Replace photo"
              title="Replace photo"
              icon={<RefreshCw size={14} aria-hidden="true" />}
            />
            <Button
              size="sm"
              variant="ghost"
              onClick={() => onChange(null)}
              aria-label="Remove photo"
              title="Remove photo"
              icon={<Trash2 size={14} aria-hidden="true" />}
            />
          </span>
        )}
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="sr-only"
        tabIndex={-1}
        aria-label="Upload invitation photo"
        onChange={(event) => {
          void handleFile(event.target.files?.[0] ?? null);
          // Allow picking the same file again after removing it.
          event.target.value = '';
        }}
      />

      {photo ? (
        <div className="mt-2 space-y-3">
          <div className="flex gap-3">
            <img
              src={photo.url || `/api/media/${photo.path}`}
              alt=""
              className="h-20 w-28 shrink-0 rounded-[var(--radius-sm)] border border-line object-cover"
            />
            <div className="min-w-0 flex-1">
              <Field label="Fit">
                {(ids) => (
                  <Select
                    {...ids}
                    value={photo.fit}
                    onChange={(event) => patch({ fit: event.target.value as InvitationPhoto['fit'] })}
                  >
                    <option value="cover">Fill the frame (crop)</option>
                    <option value="contain">Show the whole photo</option>
                  </Select>
                )}
              </Field>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <Field label={`Horizontal focus ${Math.round(photo.position_x)}%`}>
              {(ids) => (
                <input
                  {...ids}
                  type="range"
                  min={0}
                  max={100}
                  step={1}
                  value={photo.position_x}
                  onChange={(event) => patch({ position_x: Number(event.target.value) })}
                  className="w-full accent-[var(--primary-strong)]"
                />
              )}
            </Field>
            <Field label={`Vertical focus ${Math.round(photo.position_y)}%`}>
              {(ids) => (
                <input
                  {...ids}
                  type="range"
                  min={0}
                  max={100}
                  step={1}
                  value={photo.position_y}
                  onChange={(event) => patch({ position_y: Number(event.target.value) })}
                  className="w-full accent-[var(--primary-strong)]"
                />
              )}
            </Field>
            <Field label={`Zoom ${photo.zoom.toFixed(1)}×`}>
              {(ids) => (
                <input
                  {...ids}
                  type="range"
                  min={1}
                  max={2.5}
                  step={0.1}
                  value={photo.zoom}
                  onChange={(event) => patch({ zoom: Number(event.target.value) })}
                  className="w-full accent-[var(--primary-strong)]"
                />
              )}
            </Field>
          </div>

          <Field label={`Opacity ${Math.round((photo.opacity ?? 1) * 100)}%`}>
            {(ids) => (
              <input
                {...ids}
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={photo.opacity ?? 1}
                onChange={(event) => patch({ opacity: Number(event.target.value) })}
                className="w-full accent-[var(--primary-strong)]"
              />
            )}
          </Field>

          {onPhotoAsBackgroundChange && (
            <div className="space-y-1">
              <Button
                size="sm"
                variant="secondary"
                onClick={() => onPhotoAsBackgroundChange(!photoAsBackground)}
                aria-label={photoAsBackground ? 'Use framed photo' : 'Use as full background'}
                title={photoAsBackground ? 'Use framed photo' : 'Use as full background'}
                icon={
                  photoAsBackground ? (
                    <Frame size={14} aria-hidden="true" />
                  ) : (
                    <ImageIcon size={14} aria-hidden="true" />
                  )
                }
              />
              <p className="rsvp-hint">
                {photoAsBackground
                  ? 'Drag the photo on the preview to reposition it. Drag it off the canvas to remove it from the background.'
                  : 'Fill the whole template with this photo — no separate background needed.'}
              </p>
            </div>
          )}

          {error && (
            <p role="alert" className="text-sm text-danger">
              {error}
            </p>
          )}
        </div>
      ) : (
        <div className="mt-2">
          <Button
            variant="secondary"
            onClick={() => inputRef.current?.click()}
            loading={uploading}
            aria-label="Upload a photo"
            title="Upload a photo"
            icon={<ImagePlus size={18} aria-hidden="true" />}
          />
          <p className="rsvp-hint mt-1">
            JPG, PNG or WEBP up to 8 MB. Choose the fit and focus after uploading — the photo is
            never stretched.
          </p>
          {error && (
            <p role="alert" className="mt-1 text-sm text-danger">
              {error}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

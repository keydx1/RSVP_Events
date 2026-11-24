import { useRef, useState } from 'react';
import type { CSSProperties, PointerEvent as ReactPointerEvent, ReactNode } from 'react';
import type {
  Event,
  Guest,
  InvitationDesign,
  InvitationTextOffset,
  InvitationTextField,
} from '@/types/models';
import { formatDateTime } from '@/lib/formatters';
import { getFontPairing } from './fonts';
import { InvitationElements } from './InvitationElements';

type EditableField = InvitationTextField;

/** Uploaded photos are served by the API; older designs may only keep a path. */
function photoSource(photo: NonNullable<InvitationDesign['photo']>): string {
  return photo.url || `/api/media/${photo.path}`;
}

/**
 * One text block of the canvas. In editable mode it behaves like a Canva text
 * box: click it and type directly, and the new value is committed on blur so
 * React never fights the caret while typing.
 */
function EditableText({
  as: Tag,
  field,
  value,
  style,
  editable,
  onFieldChange,
  label,
  offset,
  onOffsetChange,
  onDragStart,
  onSelect,
}: {
  as: 'p' | 'h2';
  field: EditableField;
  value: string;
  style: CSSProperties;
  editable: boolean;
  onFieldChange?: (field: EditableField, value: string) => void;
  label: string;
  /** Drag offset and stretch in cqw, stored on the design. */
  offset?: InvitationTextOffset;
  onOffsetChange?: (field: EditableField, offset: InvitationTextOffset) => void;
  onDragStart?: () => void;
  onSelect?: (field: EditableField) => void;
}) {
  const drag = useRef<{
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    moved: boolean;
  } | null>(null);
  const [dragging, setDragging] = useState(false);

  const shift = offset ?? { x: 0, y: 0 };
  const scaleX = shift.scale_x ?? 1;
  const scaleY = shift.scale_y ?? 1;
  const transforms = [
    shift.x || shift.y ? `translate(${shift.x}cqw, ${shift.y}cqw)` : '',
    scaleX !== 1 || scaleY !== 1 ? `scale(${scaleX}, ${scaleY})` : '',
  ]
    .filter(Boolean)
    .join(' ');
  const shifted: CSSProperties = transforms
    ? { transform: transforms, transformOrigin: 'center center' }
    : {};

  // Copy blocks are editable; the date/venue and deadline lines are plain
  // text that can still be moved and stretched in the designer.
  const interactive = editable || Boolean(onOffsetChange);
  const baseStyle: CSSProperties = {
    ...style,
    ...shifted,
    minHeight: '1em',
    outline: 'none',
    // The content wrapper is click-through so a photo background can be
    // dragged; the copy itself still receives clicks and text selection.
    pointerEvents: 'auto',
    ...(interactive
      ? {
          touchAction: 'none',
          cursor: dragging ? 'grabbing' : editable ? 'text' : 'grab',
          userSelect: dragging ? 'none' : undefined,
        }
      : {}),
    ...(editable
      ? { borderBottom: '1px dashed rgba(128, 128, 128, 0.45)', borderRadius: 2 }
      : {}),
  };

  if (!editable) {
    return (
      <Tag
        data-text-field={field}
        onPointerDown={interactive ? beginMove : undefined}
        style={baseStyle}
      >
        {value}
      </Tag>
    );
  }

  /**
   * Click places the caret (so the copy is editable); dragging past a small
   * threshold moves the text instead. The same pointer handlers cover a mouse
   * and a finger, and `touch-action: none` stops the page scrolling mid-drag.
   */
  function beginMove(event: ReactPointerEvent<HTMLElement>) {
    onSelect?.(field);
    if (!onOffsetChange || event.button > 0) return;

    const node = event.currentTarget;
    drag.current = {
      startX: event.clientX,
      startY: event.clientY,
      originX: shift.x,
      originY: shift.y,
      moved: false,
    };

    const clampOffset = (value: number) => Math.max(-80, Math.min(80, value));

    const move = (pointer: PointerEvent) => {
      const state = drag.current;
      if (!state) return;

      const dx = pointer.clientX - state.startX;
      const dy = pointer.clientY - state.startY;

      if (!state.moved && Math.hypot(dx, dy) < 6) return;

      if (!state.moved) {
        state.moved = true;
        setDragging(true);
        onDragStart?.();
        window.getSelection()?.removeAllRanges();
      }

      pointer.preventDefault();
      const canvas = node.closest('[data-invitation-canvas]') as HTMLElement | null;
      const width = canvas?.getBoundingClientRect().width || 1;

      onOffsetChange(field, {
        x: clampOffset(state.originX + (dx / width) * 100),
        y: clampOffset(state.originY + (dy / width) * 100),
      });
    };

    const end = () => {
      drag.current = null;
      setDragging(false);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
    };

    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
  }

  return (
    <Tag
      role="textbox"
      data-text-field={field}
      onPointerDown={beginMove}
      onFocus={() => onSelect?.(field)}
      aria-label={label}
      aria-multiline={field === 'message'}
      contentEditable
      suppressContentEditableWarning
      spellCheck={false}
      title="Click to edit"
      style={baseStyle}
      onBlur={(event) => {
        const text = event.currentTarget.innerText.replace(/\u00a0/g, ' ').trim();
        // Clicking a block without changing it must not create a new history
        // step or freeze a date/venue line that still follows the event.
        if (text !== value) onFieldChange?.(field, text);
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape') event.currentTarget.blur();
      }}
      onPaste={(event) => {
        // Paste plain text so the design's inline styles stay intact.
        event.preventDefault();
        document.execCommand('insertText', false, event.clipboardData.getData('text/plain'));
      }}
    >
      {value}
    </Tag>
  );
}

/**
 * Renders a designed invitation.
 *
 * Every rule is an inline style on purpose: the same markup is used for the
 * on-screen preview, the guest page and the downloaded HTML file, so what the
 * organizer designs is exactly what the guest receives. No CSS variables or
 * Tailwind classes leak in, which also makes the PNG/PDF capture predictable.
 *
 * Orientation picks the frame: 3:4 portrait (an iPad held upright) or 16:9
 * landscape (a desktop screen). A photo is
 * cropped/fitted with object-fit + object-position and optional zoom, never
 * stretched, so faces and details keep their proportions in either layout.
 *
 * Landscape is much shorter than it is wide, so its type and spacing scales
 * are tuned lower than portrait's — otherwise the copy would outgrow the
 * frame. Every size is still in cqw, so the canvas scales as one piece.
 */
export function InvitationCanvas({
  design,
  event,
  guest,
  className,
  editable = false,
  onFieldChange,
  onTextOffsetChange,
  onTextDragStart,
  onTextFieldFocus,
  onPhotoFocus,
  onPhotoOffsetChange,
  onPhotoDragStart,
  onPhotoFrameChange,
  onBackgroundPhotoDismiss,
  onBackgroundFocus,
  themeAccent,
}: {
  design: InvitationDesign;
  event: Event;
  guest?: Guest | null;
  className?: string;
  /** Turn the copy blocks into click-to-type text boxes (designer only). */
  editable?: boolean;
  onFieldChange?: (field: EditableField, value: string) => void;
  /** Persist a text block dragged or stretched on the canvas (designer only). */
  onTextOffsetChange?: (field: EditableField, offset: InvitationTextOffset) => void;
  onTextDragStart?: () => void;
  /** Reports which copy block the organizer clicked, so its handles can show. */
  onTextFieldFocus?: (field: EditableField) => void;
  /** Reports that the main photo was clicked, so its handles can show. */
  onPhotoFocus?: () => void;
  onPhotoOffsetChange?: (offset: InvitationTextOffset) => void;
  onPhotoDragStart?: () => void;
  /** Repositions a full-bleed photo background as the organizer drags it. */
  onPhotoFrameChange?: (frame: { position_x: number; position_y: number }) => void;
  /** Fired when the background photo is dragged off the canvas and released. */
  onBackgroundPhotoDismiss?: () => void;
  /** Reports a click on empty canvas space, selecting the background. */
  onBackgroundFocus?: () => void;
  /** Event theme colour for ornaments and rules; the design palette is the fallback. */
  themeAccent?: string | null;
}) {
  const { palette } = design;
  // The event's theme can brand the template's accent details (rules, frames,
  // dots) so the generated link carries both the design and the theme colour.
  const accent = themeAccent ?? palette.accent;
  /* One pairing drives every text role: headline, body, eyebrow/footer, meta. */
  const type = getFontPairing(design.font);
  const when = formatDateTime(event.starts_at);
  const where = [event.venue_name, event.venue_address].filter(Boolean).join(' · ');

  const isLandscape = design.orientation === 'landscape';
  const photo = design.photo ?? null;
  const hiddenFields = new Set<InvitationTextField>(design.hidden_text_fields ?? []);
  const hidden = (field: InvitationTextField) => hiddenFields.has(field);
  const showDeadline =
    (Boolean(event.rsvp_deadline) || Boolean(design.text_overrides?.deadline)) &&
    !hidden('deadline');
  const showFooter = (editable || Boolean(design.footer)) && !hidden('footer');

  const shell: CSSProperties = {
    position: 'relative',
    display: 'flex',
    flexDirection: isLandscape ? 'row' : 'column',
    justifyContent: 'center',
    alignItems: 'stretch',
    aspectRatio: isLandscape ? '16 / 9' : '3 / 4',
    width: '100%',
    overflow: 'hidden',
    background: design.background_removed ? 'transparent' : palette.bg,
    color: palette.ink,
    textAlign: design.align,
    borderRadius: 20,
    fontFamily: type.body,
    /*
     * Text sizes below are in cqw (1% of this canvas' width), not vw. That
     * keeps type proportionally correct at every preview size and export width
     * instead of growing with the browser window.
     */
    containerType: 'inline-size',
  };

  const content: CSSProperties = {
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'center',
    flex: '1 1 0',
    minWidth: 0,
    minHeight: 0,
    /*
     * Landscape only ever scales down, never clamps up to a floor: on a phone
     * the frame is ~330×185, and a rem floor makes the copy outgrow it. With
     * `min()` the whole design shrinks as one piece — a small desktop screen —
     * instead of clipping.
     */
    padding: isLandscape
      ? 'min(3.6cqw, 2.6rem)'
      : 'clamp(1.4rem, 7.5cqw, 3.25rem)',
    textAlign: design.align,
    // Empty copy space must let a full-bleed photo background receive drags;
    // the text blocks opt back into pointer events individually.
    pointerEvents: 'none',
  };

  // A landscape canvas spans the desktop width, so the copy gets its own
  // readable column instead of stretching into very long lines. The column is
  // centred (or left-aligned) to match the chosen alignment.
  const contentInner: CSSProperties = {
    display: 'flex',
    flexDirection: 'column',
    gap: isLandscape ? 'min(1.2cqw, 0.8rem)' : 'clamp(0.55rem, 2.2cqw, 0.95rem)',
    width: '100%',
    maxWidth: isLandscape ? '34rem' : undefined,
    margin: design.align === 'center' ? '0 auto' : 0,
  };

  const ornament = design.ornament;
  const decorations: ReactNode[] = [];

  if (ornament === 'frame') {
    decorations.push(
      <span
        key="frame"
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: '1rem',
          border: `1px solid ${accent}`,
          borderRadius: 10,
          pointerEvents: 'none',
        }}
      />,
      <span
        key="frame-inner"
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: '1.35rem',
          border: `1px solid ${accent}`,
          opacity: 0.45,
          borderRadius: 8,
          pointerEvents: 'none',
        }}
      />,
    );
  }

  if (ornament === 'band') {
    decorations.push(
      <span
        key="band-top"
        aria-hidden="true"
        style={{ position: 'absolute', inset: '0 0 auto 0', height: 8, background: accent }}
      />,
      <span
        key="band-bottom"
        aria-hidden="true"
        style={{ position: 'absolute', inset: 'auto 0 0 0', height: 8, background: palette.primary }}
      />,
    );
  }

  if (ornament === 'dots') {
    decorations.push(
      <span
        key="dot-1"
        aria-hidden="true"
        style={{
          position: 'absolute',
          top: '-18%',
          right: '-14%',
          width: '46%',
          aspectRatio: '1 / 1',
          borderRadius: '50%',
          background: accent,
          opacity: 0.35,
        }}
      />,
      <span
        key="dot-2"
        aria-hidden="true"
        style={{
          position: 'absolute',
          bottom: '-20%',
          left: '-16%',
          width: '54%',
          aspectRatio: '1 / 1',
          borderRadius: '50%',
          background: palette.primary,
          opacity: 0.16,
        }}
      />,
    );
  }

  const rule = (width: number): CSSProperties => ({
    // Scale the accent rule with the canvas, like the type around it.
    width: `clamp(${width * 0.75}px, ${(width / 5).toFixed(1)}cqw, ${width * 1.6}px)`,
    height: 1,
    margin: design.align === 'center' ? '0 auto' : 0,
    background: accent,
    opacity: 0.8,
  });

  const photoAdjust = design.photo_adjust;
  const photoShift: CSSProperties = photoAdjust
    ? {
        transform: `translate(${photoAdjust.x}cqw, ${photoAdjust.y}cqw) scale(${photoAdjust.scale_x ?? 1}, ${photoAdjust.scale_y ?? 1})`,
        transformOrigin: 'center center',
      }
    : {};

  /** Drag the whole main photo block in the designer, like a picture layer. */
  function beginPhotoMove(event: ReactPointerEvent<HTMLDivElement>) {
    onPhotoFocus?.();
    if (!onPhotoOffsetChange || event.button > 0) return;

    const node = event.currentTarget;
    const origin = design.photo_adjust ?? { x: 0, y: 0 };
    const startX = event.clientX;
    const startY = event.clientY;
    let moved = false;

    const move = (pointer: PointerEvent) => {
      const dx = pointer.clientX - startX;
      const dy = pointer.clientY - startY;
      if (!moved && Math.hypot(dx, dy) < 6) return;

      if (!moved) {
        moved = true;
        onPhotoDragStart?.();
      }

      pointer.preventDefault();
      const canvas = node.closest('[data-invitation-canvas]') as HTMLElement | null;
      const width = canvas?.getBoundingClientRect().width || 1;
      const clamp = (value: number) => Math.max(-80, Math.min(80, value));

      onPhotoOffsetChange({
        ...origin,
        x: clamp(origin.x + (dx / width) * 100),
        y: clamp(origin.y + (dy / width) * 100),
        scale_x: origin.scale_x ?? 1,
        scale_y: origin.scale_y ?? 1,
      });
    };

    const end = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
    };

    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
  }

  /** Drag a full-bleed photo background through its focal point. */
  function beginBackgroundPhotoMove(event: ReactPointerEvent<HTMLDivElement>) {
    onBackgroundFocus?.();
    if (!editable || !onPhotoFrameChange || !photo || event.button > 0) return;

    const node = event.currentTarget;
    const bounds = node.getBoundingClientRect();
    const startX = event.clientX;
    const startY = event.clientY;
    const originX = photo.position_x;
    const originY = photo.position_y;
    let moved = false;
    let outside = false;

    const move = (pointer: PointerEvent) => {
      const dx = pointer.clientX - startX;
      const dy = pointer.clientY - startY;
      if (!moved && Math.hypot(dx, dy) < 6) return;

      if (!moved) {
        moved = true;
        onPhotoDragStart?.();
      }

      pointer.preventDefault();
      const margin = 32;
      outside =
        pointer.clientX < bounds.left - margin ||
        pointer.clientX > bounds.right + margin ||
        pointer.clientY < bounds.top - margin ||
        pointer.clientY > bounds.bottom + margin;

      const canvas = node.closest('[data-invitation-canvas]') as HTMLElement | null;
      const rect = canvas?.getBoundingClientRect();
      const width = rect?.width || 1;
      const height = rect?.height || 1;
      const clamp = (value: number) => Math.max(0, Math.min(100, value));

      // object-position percentages are inverse to the visible image movement:
      // dragging right shows more of the left edge, so the focal point decreases.
      onPhotoFrameChange({
        position_x: clamp(originX - (dx / width) * 100),
        position_y: clamp(originY - (dy / height) * 100),
      });
    };

    const end = (pointer: PointerEvent) => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);

      const margin = 32;
      const releasedOutside =
        pointer.clientX < bounds.left - margin ||
        pointer.clientX > bounds.right + margin ||
        pointer.clientY < bounds.top - margin ||
        pointer.clientY > bounds.bottom + margin;

      if (moved && (outside || releasedOutside)) onBackgroundPhotoDismiss?.();
    };

    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
  }

  return (
    <div
      className={className}
      data-invitation-canvas
      onPointerDown={(event) => {
        if (!onBackgroundFocus) return;
        const target = event.target as HTMLElement;
        // Text and the main photo select themselves; everything else on empty
        // canvas space selects the background so it can be removed.
        if (target.closest('[data-text-field], [data-photo-block]')) return;
        onBackgroundFocus();
      }}
      style={shell}
    >
      {photo && design.photo_as_background && (
        <div
          data-background-photo
          onPointerDown={beginBackgroundPhotoMove}
          style={{
            position: 'absolute',
            inset: 0,
            overflow: 'hidden',
            zIndex: 0,
            background: design.background_removed ? 'transparent' : palette.bg,
            ...(editable && onPhotoFrameChange
              ? { touchAction: 'none', cursor: 'grab' }
              : { pointerEvents: 'none' }),
          }}
        >
          <img
            src={photoSource(photo)}
            alt={event.title ? `${event.title} invitation background` : 'Invitation background'}
            draggable={false}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              objectPosition: `${photo.position_x}% ${photo.position_y}%`,
              transform: `scale(${photo.zoom || 1})`,
              transformOrigin: `${photo.position_x}% ${photo.position_y}%`,
              opacity: photo.opacity ?? 1,
              display: 'block',
            }}
          />
        </div>
      )}

      {decorations}

      {photo && !design.photo_as_background && (
        <div
          data-photo-block
          onPointerDown={onPhotoOffsetChange ? beginPhotoMove : undefined}
          style={{
            position: 'relative',
            flex: isLandscape ? '0 0 42%' : '0 0 38%',
            minWidth: 0,
            minHeight: 0,
            overflow: 'hidden',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: design.background_removed ? 'transparent' : palette.bg,
            ...(onPhotoOffsetChange
              ? { touchAction: 'none', cursor: 'grab' }
              : {}),
            ...(isLandscape
              ? { borderRight: `1px solid ${accent}` }
              : { borderBottom: `1px solid ${accent}` }),
            ...photoShift,
          }}
        >
          <img
            src={photoSource(photo)}
            alt={event.title ? `${event.title} invitation photo` : 'Invitation photo'}
            style={{
              width: '100%',
              height: '100%',
              objectFit: photo.fit,
              objectPosition: `${photo.position_x}% ${photo.position_y}%`,
              transform: `scale(${photo.zoom || 1})`,
              // Zoom grows away from the chosen focal point, so the framing the
              // organizer picked stays put instead of drifting to the centre.
              transformOrigin: `${photo.position_x}% ${photo.position_y}%`,
              opacity: photo.opacity ?? 1,
              display: 'block',
            }}
          />
        </div>
      )}

      <div style={content}>
        <div style={contentInner}>
        {ornament === 'line' && <span aria-hidden="true" style={rule(56)} />}

        {!hidden('subtitle') && (editable || design.subtitle) && (
          <EditableText
            as="p"
            field="subtitle"
            value={design.subtitle}
            label="Eyebrow line"
            editable={editable}
            onFieldChange={onFieldChange}
            offset={design.text_offsets?.subtitle}
            onOffsetChange={onTextOffsetChange}
            onDragStart={onTextDragStart}
            onSelect={onTextFieldFocus}
            style={{
              margin: 0,
              fontFamily: type.accent,
              fontSize: isLandscape ? 'min(1.8cqw, 0.8rem)' : 'clamp(0.65rem, 2.4cqw, 0.85rem)',
              fontWeight: 600,
              letterSpacing: type.accentSpacing,
              textTransform: type.accentTransform,
              color: palette.primary,
            }}
          />
        )}

        {!hidden('headline') && (
        <EditableText
          as="h2"
          field="headline"
          value={design.headline || event.title}
          label="Headline"
          editable={editable}
          onFieldChange={onFieldChange}
          offset={design.text_offsets?.headline}
          onOffsetChange={onTextOffsetChange}
          onDragStart={onTextDragStart}
          onSelect={onTextFieldFocus}
          style={{
            margin: 0,
            fontFamily: type.display,
            fontSize: isLandscape
              ? 'min(4.2cqw, 2.8rem)'
              : 'clamp(1.55rem, 8.2cqw, 3.2rem)',
            lineHeight: 1.12,
            fontWeight: type.displayWeight,
            fontStyle: type.displayStyle,
            textTransform: type.displayTransform,
            letterSpacing: type.displaySpacing,
            color: palette.ink,
            overflowWrap: 'break-word',
          }}
        />
        )}

        {!hidden('meta') && <span aria-hidden="true" style={rule(64)} />}

        {!hidden('meta') && (
        <EditableText
          as="p"
          field="meta"
          value={design.text_overrides?.meta ?? `${when}${where ? ` · ${where}` : ''}`}
          label="Date and venue"
          editable={editable}
          onFieldChange={onFieldChange}
          offset={design.text_offsets?.meta}
          onOffsetChange={onTextOffsetChange}
          onDragStart={onTextDragStart}
          onSelect={onTextFieldFocus}
          style={{
            margin: 0,
            fontFamily: type.meta,
            fontSize: isLandscape ? 'min(1.9cqw, 0.9rem)' : 'clamp(0.78rem, 2.7cqw, 0.95rem)',
            color: palette.muted,
          }}
        />
        )}

        {guest?.name && (
          <p
            style={{
              margin: 0,
              fontFamily: type.body,
              fontSize: 'clamp(0.8rem, 2.9cqw, 1rem)',
              fontStyle: 'italic',
              color: palette.ink,
            }}
          >
            Dear {guest.name},
          </p>
        )}

        {!hidden('message') && (editable || design.message) && (
          <EditableText
            as="p"
            field="message"
            value={design.message}
            label="Message"
            editable={editable}
            onFieldChange={onFieldChange}
            offset={design.text_offsets?.message}
            onOffsetChange={onTextOffsetChange}
            onDragStart={onTextDragStart}
            onSelect={onTextFieldFocus}
            style={{
              margin: 0,
              fontFamily: type.body,
              fontSize: isLandscape ? 'min(2cqw, 0.95rem)' : 'clamp(0.8rem, 2.9cqw, 1rem)',
              lineHeight: isLandscape ? 1.6 : 1.7,
              color: palette.muted,
              whiteSpace: 'pre-line',
            }}
          />
        )}

        {(showDeadline || showFooter) && (
        <div
          style={{
            marginTop: isLandscape ? 'min(1.1cqw, 0.7rem)' : 'clamp(0.45rem, 1.8cqw, 0.95rem)',
            paddingTop: isLandscape ? 'min(1.1cqw, 0.7rem)' : 'clamp(0.55rem, 1.8cqw, 0.95rem)',
            borderTop: `1px solid ${accent}`,
            display: 'flex',
            flexDirection: 'column',
            gap: '0.35rem',
          }}
        >
          {showDeadline && (
            <EditableText
              as="p"
              field="deadline"
              value={
                design.text_overrides?.deadline ??
                `Kindly reply by ${formatDateTime(event.rsvp_deadline)}`
              }
              label="RSVP deadline"
              editable={editable}
              onFieldChange={onFieldChange}
              offset={design.text_offsets?.deadline}
              onOffsetChange={onTextOffsetChange}
              onDragStart={onTextDragStart}
              onSelect={onTextFieldFocus}
              style={{
                margin: 0,
                fontFamily: type.meta,
                fontSize: isLandscape ? 'min(1.7cqw, 0.78rem)' : 'clamp(0.7rem, 2.3cqw, 0.82rem)',
                color: palette.muted,
              }}
            />
          )}
          {showFooter && (
            <EditableText
              as="p"
              field="footer"
              value={design.footer}
              label="Footer line"
              editable={editable}
              onFieldChange={onFieldChange}
              offset={design.text_offsets?.footer}
              onOffsetChange={onTextOffsetChange}
              onDragStart={onTextDragStart}
              onSelect={onTextFieldFocus}
              style={{
                margin: 0,
                fontFamily: type.accent,
                fontSize: isLandscape ? 'min(1.8cqw, 0.8rem)' : 'clamp(0.7rem, 2.4cqw, 0.85rem)',
                letterSpacing: type.accentSpacing,
                color: palette.primary,
              }}
            />
          )}
        </div>
        )}
        </div>
      </div>

      {/* Freeform drag-and-drop layer, drawn above the base layout. */}
      <InvitationElements design={design} />
    </div>
  );
}

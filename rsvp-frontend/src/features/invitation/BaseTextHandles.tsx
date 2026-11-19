import { useRef } from 'react';
import type { CSSProperties, PointerEvent as ReactPointerEvent } from 'react';
import { Trash2 } from 'lucide-react';
import type { InvitationTextOffset } from '@/types/models';

/** The measured, unzoomed box of one copy block on the invitation canvas. */
export interface BaseTextBox {
  left: number;
  top: number;
  width: number;
  height: number;
}

type Direction = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';

const HANDLES: Array<{ direction: Direction; left: string; top: string; cursor: string }> = [
  { direction: 'nw', left: '0%', top: '0%', cursor: 'nwse-resize' },
  { direction: 'n', left: '50%', top: '0%', cursor: 'ns-resize' },
  { direction: 'ne', left: '100%', top: '0%', cursor: 'nesw-resize' },
  { direction: 'e', left: '100%', top: '50%', cursor: 'ew-resize' },
  { direction: 'se', left: '100%', top: '100%', cursor: 'nwse-resize' },
  { direction: 's', left: '50%', top: '100%', cursor: 'ns-resize' },
  { direction: 'sw', left: '0%', top: '100%', cursor: 'nesw-resize' },
  { direction: 'w', left: '0%', top: '50%', cursor: 'ew-resize' },
];

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
const round = (value: number) => Math.round(value * 100) / 100;

/**
 * Picture-style handles for the invitation's layout blocks.
 *
 * A layout block (copy or the main photo) is not a freeform element, so its
 * dimensions come from the rendered DOM. This overlay draws a frame around the
 * measured block and turns every handle drag into a `scale_x`/`scale_y`
 * multiplier (plus a small position shift so the edge follows the pointer
 * instead of growing from the middle). It lives outside the exported canvas, so
 * handles never appear in a downloaded PNG/PDF.
 */
export function BaseTextHandles({
  field,
  box,
  offset,
  canvasWidth,
  zoom,
  lockAspect,
  onChange,
  onStart,
  onDelete,
  deleteLabel = 'Delete text',
  selectionInk = 'var(--primary-strong)',
  selectionBg = 'var(--bg-alt)',
}: {
  field: string;
  box: BaseTextBox;
  offset: InvitationTextOffset;
  /** Canvas width in layout pixels (without the zoom multiplier). */
  canvasWidth: number;
  /** Current preview zoom as a multiplier, e.g. 1.25. */
  zoom: number;
  lockAspect: boolean;
  onChange: (field: string, offset: InvitationTextOffset) => void;
  onStart: () => void;
  /** Shows a trash button on the selection frame when provided. */
  onDelete?: () => void;
  deleteLabel?: string;
  /** Template ink, so the frame stays visible over any artwork. */
  selectionInk?: string;
  /** Template background, used to outline filled handles. */
  selectionBg?: string;
}) {
  const active = useRef(false);

  function beginResize(event: ReactPointerEvent<HTMLSpanElement>, direction: Direction) {
    event.preventDefault();
    event.stopPropagation();
    if (active.current) return;
    active.current = true;
    onStart();

    const zoomFactor = zoom || 1;
    const start = {
      pointerX: event.clientX,
      pointerY: event.clientY,
      width: Math.max(box.width, 1),
      height: Math.max(box.height, 1),
      offset: {
        x: offset.x,
        y: offset.y,
        scale_x: offset.scale_x ?? 1,
        scale_y: offset.scale_y ?? 1,
      },
      direction,
    };

    const move = (pointer: PointerEvent) => {
      const dx = (pointer.clientX - start.pointerX) / zoomFactor;
      const dy = (pointer.clientY - start.pointerY) / zoomFactor;
      const east = direction.includes('e');
      const west = direction.includes('w');
      const north = direction.includes('n');
      const south = direction.includes('s');

      let scaleX = start.offset.scale_x;
      let scaleY = start.offset.scale_y;

      if (east) scaleX = start.offset.scale_x * ((start.width + dx) / start.width);
      if (west) scaleX = start.offset.scale_x * ((start.width - dx) / start.width);
      if (south) scaleY = start.offset.scale_y * ((start.height + dy) / start.height);
      if (north) scaleY = start.offset.scale_y * ((start.height - dy) / start.height);

      // Corners can keep the text's proportions, exactly like the picture
      // aspect-ratio lock; the side handles are always independent.
      if (lockAspect && (east || west) && (north || south)) {
        const factorX = scaleX / start.offset.scale_x;
        const factorY = scaleY / start.offset.scale_y;
        const factor = Math.abs(factorX - 1) >= Math.abs(factorY - 1) ? factorX : factorY;
        scaleX = start.offset.scale_x * factor;
        scaleY = start.offset.scale_y * factor;
      }

      scaleX = clamp(scaleX, 0.25, 4);
      scaleY = clamp(scaleY, 0.25, 4);

      // Keep the opposite edge still: scaling happens around the text centre,
      // so shift the block by half of the growth toward the dragged side.
      const cqw = 100 / Math.max(canvasWidth, 1);
      const grownWidth = start.width * (scaleX / start.offset.scale_x) - start.width;
      const grownHeight = start.height * (scaleY / start.offset.scale_y) - start.height;
      let x = start.offset.x;
      let y = start.offset.y;

      if (east) x += (grownWidth / 2) * cqw;
      if (west) x -= (grownWidth / 2) * cqw;
      if (south) y += (grownHeight / 2) * cqw;
      if (north) y -= (grownHeight / 2) * cqw;

      onChange(field, {
        x: round(clamp(x, -80, 80)),
        y: round(clamp(y, -80, 80)),
        scale_x: round(scaleX),
        scale_y: round(scaleY),
      });
    };

    const end = () => {
      active.current = false;
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
    };

    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
  }

  const frame: CSSProperties = {
    position: 'absolute',
    left: box.left,
    top: box.top,
    width: box.width,
    height: box.height,
    border: `1px dashed ${selectionInk}`,
    borderRadius: 4,
    pointerEvents: 'none',
  };

  return (
    <div
      data-export-ignore="true"
      style={{ position: 'absolute', inset: 0, zIndex: 40, pointerEvents: 'none' }}
    >
      <div aria-hidden="true" style={frame}>
        {HANDLES.map((handle) => (
          <span
            key={handle.direction}
            role="presentation"
            onPointerDown={(event) => beginResize(event, handle.direction)}
            style={{
              position: 'absolute',
              left: handle.left,
              top: handle.top,
              width: 14,
              height: 14,
              transform: 'translate(-50%, -50%)',
              borderRadius: 3,
              border: `1.5px solid ${selectionBg}`,
              background: selectionInk,
              boxShadow: '0 1px 3px rgba(0,0,0,0.25)',
              cursor: handle.cursor,
              pointerEvents: 'auto',
              touchAction: 'none',
            }}
          />
        ))}
      </div>

      {onDelete && (
        <button
          type="button"
          data-export-ignore="true"
          aria-label={deleteLabel}
          title={deleteLabel}
          onPointerDown={(event) => event.stopPropagation()}
          onClick={(event) => {
            event.stopPropagation();
            onDelete();
          }}
          className="absolute grid h-8 w-8 place-items-center rounded-[var(--radius-sm)] border shadow-[var(--shadow-sm)] transition hover:opacity-80"
          style={{
            left: box.left + box.width,
            // Float above the frame, unless the text sits at the very top of
            // the canvas — then tuck the button just below it instead.
            top: box.top >= 44 ? box.top - 40 : box.top + box.height + 8,
            transform: 'translateX(-100%)',
            backgroundColor: selectionInk,
            color: selectionBg,
            borderColor: selectionBg,
            pointerEvents: 'auto',
            touchAction: 'manipulation',
          }}
        >
          <Trash2 size={15} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

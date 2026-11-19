import { useEffect, useRef, useState } from 'react';
import type { CSSProperties, PointerEvent as ReactPointerEvent } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Image as ImageIcon,
  Lock,
  Pencil,
  RotateCw,
  Trash2,
} from 'lucide-react';
import type { InvitationElement } from '@/types/models';
import { cn } from '@/components/ui/cn';

type Change = Partial<InvitationElement>;
type Handle = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';
export type ElementAction =
  | 'duplicate'
  | 'delete'
  | 'forward'
  | 'backward'
  | 'lock'
  | 'rotate'
  | 'background';

/** Clamp a geometry value to the range the API accepts. */
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

const MIN_SIZE = 2;

const HANDLES: Array<{ id: Handle; x: number; y: number; cursor: string }> = [
  { id: 'nw', x: 0, y: 0, cursor: 'nwse-resize' },
  { id: 'n', x: 50, y: 0, cursor: 'ns-resize' },
  { id: 'ne', x: 100, y: 0, cursor: 'nesw-resize' },
  { id: 'e', x: 100, y: 50, cursor: 'ew-resize' },
  { id: 'se', x: 100, y: 100, cursor: 'nwse-resize' },
  { id: 's', x: 50, y: 100, cursor: 'ns-resize' },
  { id: 'sw', x: 0, y: 100, cursor: 'nesw-resize' },
  { id: 'w', x: 0, y: 50, cursor: 'ew-resize' },
];

const DIRS: Record<Handle, { x: number; y: number }> = {
  nw: { x: -1, y: -1 },
  n: { x: 0, y: -1 },
  ne: { x: 1, y: -1 },
  e: { x: 1, y: 0 },
  se: { x: 1, y: 1 },
  s: { x: 0, y: 1 },
  sw: { x: -1, y: 1 },
  w: { x: -1, y: 0 },
};

/** Corner resize with an optional aspect lock, in visual (pixel) terms. */
function resizeBox(
  origin: { x: number; y: number; w: number; h: number },
  handle: Handle,
  dx: number,
  dy: number,
  rect: DOMRect,
  keepRatio: boolean,
) {
  const dir = DIRS[handle];
  let w = origin.w;
  let h = origin.h;

  if (dir.x !== 0) w = clamp(origin.w + dx * dir.x, MIN_SIZE, 150);
  if (dir.y !== 0) h = clamp(origin.h + dy * dir.y, MIN_SIZE, 150);

  const corner = dir.x !== 0 && dir.y !== 0;

  if (corner && keepRatio && origin.h > 0) {
    // Preserve the picture as it appears on screen: the canvas is not square,
    // so percentages alone would distort the ratio.
    const aspect = (origin.w * rect.width) / (origin.h * rect.height);
    const widthDriven = Math.abs(dx) >= Math.abs(dy);

    if (widthDriven) {
      h = clamp((w * rect.width) / (aspect * rect.height), MIN_SIZE, 150);
    } else {
      w = clamp((h * rect.height * aspect) / rect.width, MIN_SIZE, 150);
    }
  }

  // West/north handles move the origin so the opposite edge stays put.
  const x = dir.x < 0 ? origin.x + (origin.w - w) : origin.x;
  const y = dir.y < 0 ? origin.y + (origin.h - h) : origin.y;

  return {
    x: clamp(x, -25, 125),
    y: clamp(y, -25, 125),
    w: clamp(w, MIN_SIZE, 150),
    h: clamp(h, MIN_SIZE, 150),
  };
}

/**
 * Canva-style editing boxes drawn over the canvas.
 *
 * A selected element shows eight handles (four corners, four sides), a rotate
 * handle and a floating toolbar. Side handles change one dimension on their own
 * (free stretch); corners keep the picture's ratio when "Lock ratio" is on or
 * Shift is held. Geometry is converted from pixels to canvas percentages with
 * the wrapper's rect, so dragging and resizing are resolution-independent and
 * save identically for phones and desktops.
 *
 * Text elements can be edited in place: double-click opens a textarea exactly
 * over the text box, and every keystroke updates the canvas behind it.
 */
export function ElementOverlay({
  elements,
  selectedId,
  lockAspect = true,
  onSelect,
  onChange,
  onInteractionStart,
  onAction,
  className,
  selectionInk = 'var(--primary-strong)',
  selectionBg = 'var(--panel)',
}: {
  elements: InvitationElement[];
  selectedId: string | null;
  /** Corner handles keep the element's ratio; side handles always stretch. */
  lockAspect?: boolean;
  onSelect: (id: string | null) => void;
  onChange: (id: string, changes: Change) => void;
  onInteractionStart: () => void;
  onAction?: (action: ElementAction, element: InvitationElement) => void;
  className?: string;
  /** Template ink, used for the selection line and filled handles. */
  selectionInk?: string;
  /** Template background, used behind icons and around handles. */
  selectionBg?: string;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [editingId, setEditingId] = useState<string | null>(null);

  // Selecting another element closes the in-place editor so it can never float
  // over a box the organizer is no longer editing.
  useEffect(() => {
    if (editingId && selectedId !== editingId) setEditingId(null);
  }, [editingId, selectedId]);

  function beginGesture(
    event: ReactPointerEvent,
    element: InvitationElement,
    mode: 'move' | 'rotate' | Handle,
  ) {
    if (element.locked) return;
    event.preventDefault();
    event.stopPropagation();
    onSelect(element.id);
    onInteractionStart();
    setEditingId(null);

    const rect = wrapRef.current?.getBoundingClientRect();
    if (!rect) return;

    const startX = event.clientX;
    const startY = event.clientY;
    const origin = {
      x: element.x,
      y: element.y,
      w: element.w,
      h: element.h,
      rotation: element.rotation ?? 0,
    };

    const move = (pointer: PointerEvent) => {
      const dx = ((pointer.clientX - startX) / rect.width) * 100;
      const dy = ((pointer.clientY - startY) / rect.height) * 100;

      if (mode === 'move') {
        onChange(element.id, {
          x: clamp(origin.x + dx, -25, 125),
          y: clamp(origin.y + dy, -25, 125),
        });
        return;
      }

      if (mode === 'rotate') {
        // Rotation is measured around the element's centre, from the pointer.
        const centreX = rect.left + ((origin.x + origin.w / 2) / 100) * rect.width;
        const centreY = rect.top + ((origin.y + origin.h / 2) / 100) * rect.height;
        const angle =
          (Math.atan2(pointer.clientY - centreY, pointer.clientX - centreX) * 180) / Math.PI;
        onChange(element.id, { rotation: Math.round(clamp(angle + 90, -180, 180)) });
        return;
      }

      const geometry = resizeBox(origin, mode, dx, dy, rect, lockAspect || pointer.shiftKey);

      if (element.type === 'text') {
        // Text should feel like a picture when a handle is dragged: the type
        // scales with the box instead of only changing the invisible box.
        const font = element.font_size ?? 4;
        const ratio = Math.sqrt(
          Math.max(
            0.01,
            (geometry.w / Math.max(origin.w, 0.01)) * (geometry.h / Math.max(origin.h, 0.01)),
          ),
        );

        onChange(element.id, {
          ...geometry,
          font_size: Math.round(clamp(font * ratio, 1, 40) * 10) / 10,
        });
        return;
      }

      onChange(element.id, geometry);
    };

    const end = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
    };

    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end);
    // A cancelled touch gesture (a system swipe, or the browser taking over)
    // still ends cleanly instead of leaving a drag listener attached.
    window.addEventListener('pointercancel', end);
  }

  const editingElement = elements.find((element) => element.id === editingId) ?? null;

  return (
    <div
      ref={wrapRef}
      data-export-ignore="true"
      // The layer itself is transparent: it must never swallow clicks meant for
      // the invitation's own text, which stays click-to-edit underneath. Only
      // the element boxes below opt back into pointer events.
      className={cn('pointer-events-none absolute inset-0', className)}
    >
      {elements.map((element) => {
        const selected = element.id === selectedId;
        const toolbarBelow = element.y < 14;

        return (
          <div
            key={element.id}
            role="button"
            tabIndex={element.locked ? -1 : 0}
            aria-label={`Select ${element.type} element${element.locked ? ' (locked)' : ''}`}
            aria-pressed={selected}
            onPointerDown={(event) => beginGesture(event, element, 'move')}
            onDoubleClick={(event) => {
              event.stopPropagation();
              if (element.type === 'text' && !element.locked) {
                onSelect(element.id);
                onInteractionStart();
                setEditingId(element.id);
              }
            }}
            onClick={(event) => {
              event.stopPropagation();
              onSelect(element.id);
            }}
            onKeyDown={(keyEvent) => {
              if (keyEvent.key === 'Enter' || keyEvent.key === ' ') {
                keyEvent.preventDefault();
                onSelect(element.id);
              }
            }}
            className={cn(
              'pointer-events-auto absolute touch-none select-none',
              element.locked ? 'cursor-not-allowed' : 'cursor-move',
              'outline',
              selected ? 'outline-2' : 'outline-1',
            )}
            style={{
              outlineColor: selectionInk,
              outlineStyle: selected ? 'solid' : 'dashed',
              left: `${element.x}%`,
              top: `${element.y}%`,
              width: `${element.w}%`,
              height: `${element.h}%`,
              transform: `rotate(${element.rotation ?? 0}deg)`,
              opacity: element.opacity ?? 1,
              zIndex: (element.z ?? 1) + 10,
              // Inline as well as the `touch-none` class: this is what lets a
              // finger drag an element instead of scrolling the page on iOS and
              // Android.
              touchAction: 'none',
            }}
          >
            {selected && !element.locked && (
              <>
                {/* Floating toolbar — every action also lives in the panel. */}
                <div
                  role="toolbar"
                  aria-label="Element actions"
                  onPointerDown={(event) => event.stopPropagation()}
                  className="absolute left-0 z-30 flex items-center gap-0.5 rounded-[var(--radius-sm)] border p-0.5 whitespace-nowrap shadow-[var(--shadow-sm)]"
                  style={{
                    backgroundColor: selectionInk,
                    color: selectionBg,
                    borderColor: selectionBg,
                    ...(toolbarBelow
                      ? { top: '100%', marginTop: 10 }
                      : { bottom: '100%', marginBottom: 10 }),
                  }}
                >
                  {element.type === 'text' && (
                    <button
                      type="button"
                      onClick={() => {
                        onSelect(element.id);
                        onInteractionStart();
                        setEditingId(element.id);
                      }}
                      aria-label="Edit text"
                      title="Edit text"
                      className="grid h-7 w-7 place-items-center rounded-[4px] transition hover:opacity-70"
                    >
                      <Pencil size={14} aria-hidden="true" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onAction?.('duplicate', element)}
                    aria-label="Duplicate element"
                    title="Duplicate"
                    className="grid h-7 w-7 place-items-center rounded-[4px] transition hover:opacity-70"
                  >
                    <Copy size={14} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onAction?.('forward', element)}
                    aria-label="Bring element forward"
                    title="Bring forward"
                    className="grid h-7 w-7 place-items-center rounded-[4px] transition hover:opacity-70"
                  >
                    <ArrowUp size={14} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onAction?.('backward', element)}
                    aria-label="Send element backward"
                    title="Send backward"
                    className="grid h-7 w-7 place-items-center rounded-[4px] transition hover:opacity-70"
                  >
                    <ArrowDown size={14} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onAction?.('rotate', element)}
                    aria-label="Rotate element 15 degrees"
                    title="Rotate 15°"
                    className="grid h-7 w-7 place-items-center rounded-[4px] transition hover:opacity-70"
                  >
                    <RotateCw size={14} aria-hidden="true" />
                  </button>
                  {element.type === 'image' && (
                    <button
                      type="button"
                      onClick={() => onAction?.('background', element)}
                      aria-label="Use image as background"
                      title="Use as background"
                      className="grid h-7 w-7 place-items-center rounded-[4px] transition hover:opacity-70"
                    >
                      <ImageIcon size={14} aria-hidden="true" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onAction?.('lock', element)}
                    aria-label="Lock element"
                    title="Lock"
                    className="grid h-7 w-7 place-items-center rounded-[4px] transition hover:opacity-70"
                  >
                    <Lock size={14} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onAction?.('delete', element)}
                    aria-label="Delete element"
                    title="Delete"
                    className="grid h-7 w-7 place-items-center rounded-[4px] transition hover:opacity-70"
                  >
                    <Trash2 size={14} aria-hidden="true" />
                  </button>
                </div>

                {/* Rotate handle */}
                <span
                  aria-hidden="true"
                  onPointerDown={(event) => beginGesture(event, element, 'rotate')}
                  className="absolute -top-6 left-1/2 h-3 w-3 -translate-x-1/2 cursor-grab rounded-full border-2"
                  style={{ backgroundColor: selectionInk, borderColor: selectionBg }}
                />

                {/* Eight resize handles: corners scale both sides, sides stretch one. */}
                {HANDLES.map((handle) => (
                  <span
                    key={handle.id}
                    aria-hidden="true"
                    onPointerDown={(event) => beginGesture(event, element, handle.id)}
                    className="absolute h-3.5 w-3.5 rounded-[3px] border-2"
                    style={{
                      backgroundColor: selectionInk,
                      borderColor: selectionBg,
                      touchAction: 'none',
                      left: handle.x === 100 ? undefined : `${handle.x}%`,
                      right: handle.x === 100 ? -6 : undefined,
                      top: handle.y === 100 ? undefined : `${handle.y}%`,
                      bottom: handle.y === 100 ? -6 : undefined,
                      marginLeft: handle.x === 50 ? -6 : handle.x === 0 ? -6 : undefined,
                      marginTop: handle.y === 50 ? -6 : handle.y === 0 ? -6 : undefined,
                      cursor: handle.cursor,
                    }}
                  />
                ))}
              </>
            )}
          </div>
        );
      })}

      {/* In-place text editing, exactly over the selected text box. */}
      {editingElement && editingElement.type === 'text' && (
        <textarea
          autoFocus
          aria-label="Edit text element"
          value={editingElement.text ?? ''}
          onChange={(inputEvent) =>
            onChange(editingElement.id, { text: inputEvent.target.value })
          }
          onPointerDown={(event) => event.stopPropagation()}
          onClick={(event) => event.stopPropagation()}
          onBlur={() => setEditingId(null)}
          onKeyDown={(keyEvent) => {
            keyEvent.stopPropagation();
            if (keyEvent.key === 'Escape') setEditingId(null);
          }}
          className="pointer-events-auto absolute z-40 resize-none rounded-[4px] border-2 p-1 text-sm shadow-[var(--shadow-sm)] outline-none"
          style={
            {
              borderColor: selectionInk,
              backgroundColor: selectionBg,
              color: selectionInk,
              left: `${editingElement.x}%`,
              top: `${editingElement.y}%`,
              width: `${editingElement.w}%`,
              height: `${editingElement.h}%`,
              transform: `rotate(${editingElement.rotation ?? 0}deg)`,
              textAlign: editingElement.align ?? 'left',
            } as CSSProperties
          }
        />
      )}
    </div>
  );
}

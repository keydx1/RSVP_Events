import type { CSSProperties } from 'react';
import type { InvitationDesign, InvitationElement } from '@/types/models';
import { getFontPairing } from './fonts';

/** Uploaded element images are served by the API; the URL is derived, never trusted. */
export function elementSource(element: InvitationElement): string | null {
  if (element.url) return element.url;
  if (element.src) return `/api/media/${element.src}`;
  return null;
}

function ElementView({ element, design }: { element: InvitationElement; design: InvitationDesign }) {
  const base: CSSProperties = {
    position: 'absolute',
    left: `${element.x}%`,
    top: `${element.y}%`,
    width: `${element.w}%`,
    height: `${element.h}%`,
    transform: `rotate(${element.rotation ?? 0}deg)`,
    transformOrigin: 'center',
    opacity: element.opacity ?? 1,
    zIndex: element.z ?? 1,
    // Text may overflow its box while resizing so shrinking never hides copy;
    // pictures and shapes always clip to the frame they were given.
    overflow: element.type === 'text' ? 'visible' : 'hidden',
    boxSizing: 'border-box',
  };

  if (element.type === 'image') {
    const src = elementSource(element);
    if (!src) return null;

    return (
      <div style={{ ...base, borderRadius: `${element.radius ?? 0}%` }}>
        <img
          src={src}
          alt=""
          style={{
            width: '100%',
            height: '100%',
            objectFit: element.image_fit ?? 'cover',
            display: 'block',
            borderRadius: 'inherit',
          }}
        />
      </div>
    );
  }

  if (element.type === 'shape') {
    const shape = element.shape ?? 'rectangle';
    const shared: CSSProperties = {
      ...base,
      background: shape === 'frame' || shape === 'line' ? 'transparent' : (element.fill ?? design.palette.accent),
      borderRadius:
        shape === 'circle'
          ? '50%'
          : `${element.radius ?? 0}%`,
    };

    if (shape === 'frame') {
      return (
        <div
          style={{
            ...shared,
            border: `${element.border_width ?? 0.4}cqw solid ${element.fill ?? design.palette.accent}`,
            borderRadius: `${element.radius ?? 0}%`,
          }}
        />
      );
    }

    if (shape === 'line') {
      return (
        <div
          style={{
            ...base,
            background: element.fill ?? design.palette.accent,
            borderRadius: 999,
            height: `${Math.min(element.h, 1.2)}%`,
          }}
        />
      );
    }

    return <div style={shared} />;
  }

  if (element.type === 'sticker') {
    return (
      <div
        style={{
          ...base,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: element.color ?? design.palette.accent,
          fontSize: `${Math.max(2, Math.min(element.w, element.h))}cqw`,
          lineHeight: 1,
          userSelect: 'none',
        }}
      >
        {element.sticker}
      </div>
    );
  }

  const pairing = getFontPairing(element.font ?? design.font);

  return (
    <div
      style={{
        ...base,
        display: 'flex',
        alignItems: 'center',
        justifyContent:
          element.align === 'left' ? 'flex-start' : element.align === 'right' ? 'flex-end' : 'center',
      }}
    >
      <p
        style={{
          margin: 0,
          width: '100%',
          color: element.color ?? design.palette.ink,
          fontFamily: pairing.display,
          fontSize: `${element.font_size ?? 4}cqw`,
          fontWeight: (element.weight ?? 'normal') === 'bold' ? 700 : 400,
          fontStyle: element.italic ? 'italic' : 'normal',
          textDecoration: element.underline ? 'underline' : 'none',
          letterSpacing: `${element.letter_spacing ?? 0}px`,
          textAlign: element.align ?? 'center',
          whiteSpace: 'pre-wrap',
          overflowWrap: 'break-word',
        }}
      >
        {element.text}
      </p>
    </div>
  );
}

/**
 * The freeform layer that the drag-and-drop designer edits.
 *
 * Elements are absolutely positioned in percentages of the canvas, so the same
 * saved design renders identically in the portrait/landscape frame, in the
 * designer preview, in PNG/PDF export and on the guest's phone. The layer is
 * inert here — only the designer overlay handles pointers.
 */
export function InvitationElements({ design }: { design: InvitationDesign }) {
  const elements = design.elements ?? [];
  if (!elements.length) return null;

  return (
    <div
      aria-hidden="true"
      style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 2 }}
    >
      {[...elements]
        .sort((a, b) => (a.z ?? 1) - (b.z ?? 1))
        .map((element) => (
          <ElementView key={element.id} element={element} design={design} />
        ))}
    </div>
  );
}

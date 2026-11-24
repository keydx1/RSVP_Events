import type { BannerConfig, Event } from '@/types/models';
import { getFontPairing } from './fonts';
import { InvitationElements } from './InvitationElements';

/** Resolves the banner for an event, including the legacy `banner_path` column. */
export function bannerFromEvent(event: Event): BannerConfig {
  const banner = event.banner ?? {};
  const path = banner.path ?? event.banner_path ?? undefined;

  // An event that was never customised keeps its original invitation layout:
  // no banner is rendered until the organizer saves an image or copy.
  if (!banner.title && !banner.subtitle && !path && !banner.elements?.length) {
    return {};
  }

  return {
    ...banner,
    title: banner.title ?? event.title,
    path,
    url: banner.url ?? event.banner_url ?? undefined,
  };
}

/**
 * The organizer's custom event banner.
 *
 * One component renders the public share link, the guest invitation and the
 * organizer's live editor preview, so what is customised is exactly what guests
 * open. The image is cropped with object-fit + focal point + zoom (never
 * stretched), and the frame uses a fluid height so the proportions hold from a
 * phone to a desktop.
 */
export function EventBanner({
  banner,
  className,
}: {
  banner?: BannerConfig | null;
  className?: string;
}) {
  if (!banner) return null;

  const hasImage = Boolean(banner.url || banner.path);
  const hasCopy = Boolean(banner.title || banner.subtitle);
  const hasElements = Boolean(banner.elements?.length);

  if (!hasImage && !hasCopy && !hasElements) return null;

  const colors = {
    bg: banner.colors?.bg ?? 'var(--panel-dark)',
    ink: banner.colors?.ink ?? 'var(--bg)',
    primary: banner.colors?.primary ?? 'var(--gold)',
    accent: banner.colors?.accent ?? 'var(--green-deep)',
  };

  const src = banner.url || (banner.path ? `/api/media/${banner.path}` : undefined);
  const align = banner.align ?? 'center';
  const height = Math.min(640, Math.max(160, banner.height ?? 320));
  const focusX = banner.focus_x ?? 50;
  const focusY = banner.focus_y ?? 50;
  const zoom = banner.zoom ?? 1;
  const overlay = banner.show_overlay === false ? 0 : (banner.overlay ?? 0.35);
  const type = getFontPairing(banner.font ?? 'display');

  return (
    <section
      className={className}
      style={{
        position: 'relative',
        width: '100%',
        height: `min(${height}px, 46vh)`,
        minHeight: 160,
        overflow: 'hidden',
        borderRadius: 20,
        background: colors.bg,
        containerType: 'inline-size',
        isolation: 'isolate',
      }}
    >
      {src && (
        <img
          src={src}
          alt=""
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            objectPosition: `${focusX}% ${focusY}%`,
            transform: `scale(${zoom})`,
            transformOrigin: `${focusX}% ${focusY}%`,
            display: 'block',
            zIndex: -2,
          }}
        />
      )}

      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
          background: colors.bg,
          opacity: overlay,
          zIndex: -1,
        }}
      />

      <div
        style={{
          position: 'relative',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          alignItems:
            align === 'left' ? 'flex-start' : align === 'right' ? 'flex-end' : 'center',
          height: '100%',
          padding: 'clamp(1.25rem, 5cqw, 3rem)',
          textAlign: align,
          color: colors.ink,
        }}
      >
        {banner.subtitle && (
          <p
            style={{
              margin: 0,
              fontFamily: type.accent,
              fontSize: 'clamp(0.65rem, 2.1cqw, 0.85rem)',
              letterSpacing: type.accentSpacing,
              textTransform: type.accentTransform,
              color: colors.primary,
            }}
          >
            {banner.subtitle}
          </p>
        )}

        {banner.title && (
          <h2
            style={{
              margin: '0.35rem 0 0',
              fontFamily: type.display,
              fontSize: 'clamp(1.35rem, 7cqw, 2.6rem)',
              lineHeight: 1.1,
              fontWeight: type.displayWeight,
              fontStyle: type.displayStyle,
              letterSpacing: type.displaySpacing,
              textTransform: type.displayTransform,
              overflowWrap: 'break-word',
            }}
          >
            {banner.title}
          </h2>
        )}

        <span
          aria-hidden="true"
          style={{
            display: 'block',
            width: 'clamp(3rem, 18cqw, 7rem)',
            height: 2,
            marginTop: 'clamp(0.5rem, 2cqw, 1rem)',
            background: colors.accent,
          }}
        />
      </div>

      {/* Freeform layer, drawn above the image and the copy. */}
      <InvitationElements
        elements={banner.elements}
        defaults={{ font: banner.font ?? 'display', ink: colors.ink, accent: colors.primary }}
      />
    </section>
  );
}

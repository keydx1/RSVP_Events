import { BrandMark, BrandWordmark } from '@/components/layout/Brand';

/**
 * Full-page loading state: the system mark, the status line, then the RSVP Event
 * wordmark. The wordmark itself is the progress indicator — it pulses — so the
 * screen never shows a separate spinner circle. It keeps the same green + ink
 * split as the brand in the role sidebars.
 *
 * Built phone-first: the mark and wordmark step up a size from `sm`, the copy is
 * centred, the halo scales with the viewport instead of overflowing it, and the
 * height uses `dvh` so mobile browser chrome cannot push the wordmark away.
 */
export function LoadingScreen({ label = 'Loading…' }: { label?: string }) {
  return (
    <div
      className="relative grid min-h-screen place-items-center overflow-hidden bg-bg px-6 py-10"
      /* 100dvh where supported, 100vh from the class above where it is not. */
      style={{ minHeight: '100dvh' }}
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      <span aria-hidden="true" className="rsvp-loading-glow" />

      <div className="relative flex flex-col items-center gap-7 text-center">
        <BrandMark size={128} className="h-[104px] w-[104px] sm:h-[128px] sm:w-[128px]" />

        <div className="flex flex-col items-center gap-2.5">
          <p className="text-base text-muted sm:text-lg">{label}</p>
          <BrandWordmark className="rsvp-loading-wordmark text-[28px] sm:text-[34px]" />
        </div>
      </div>
    </div>
  );
}

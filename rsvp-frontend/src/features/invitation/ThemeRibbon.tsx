import type { Theme } from '@/types/models';

/**
 * The event's theme, shown inside its generated links.
 *
 * The template decides the invitation artwork; the theme decides the colours.
 * Drawing the name, a brand rule and the palette swatches at the top of the
 * link makes both features visible to the guest and proves the applied theme
 * actually reached the public page. Nothing renders until a theme is applied.
 */
export function ThemeRibbon({ theme }: { theme?: Theme | null }) {
  const colors = theme?.colors;
  if (!theme || !colors) return null;

  const primary = colors.primary ?? 'var(--green-deep)';
  const accent = colors.accent ?? 'var(--green)';
  const swatches = [colors.primary, colors.accent, colors.bg, colors.ink].filter(
    (color): color is string => Boolean(color),
  );

  return (
    <div
      className="overflow-hidden rounded-[var(--radius-sm)] border border-line"
      style={{ background: colors.bg ?? 'var(--bg-alt)' }}
    >
      <span
        aria-hidden="true"
        className="block h-1.5 w-full"
        style={{ background: `linear-gradient(90deg, ${primary}, ${accent})` }}
      />

      <div className="flex flex-wrap items-center justify-center gap-2 px-3 py-2">
        <span
          className="text-center text-[11px] font-semibold tracking-[0.18em] uppercase"
          style={{ color: colors.ink ?? 'var(--ink)' }}
        >
          {theme.name}
        </span>

        {swatches.length > 0 && (
          <span className="flex items-center gap-1" aria-label="Theme colours">
            {swatches.map((color) => (
              <span
                key={color}
                className="h-3 w-3 rounded-full border border-black/10"
                style={{ background: color }}
              />
            ))}
          </span>
        )}
      </div>
    </div>
  );
}

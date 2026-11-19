import type { InvitationFont } from '@/types/models';

/**
 * One complete typographic voice for an invitation.
 *
 * Every stack is built from system fonts on purpose. The invitation canvas is
 * captured to PNG/PDF with `html-to-image` (`skipFonts: true`), and a webfont
 * fetched from a CDN would silently fall back to a default face in that
 * capture. System stacks render identically on screen, in the download and on
 * the guest page, and need no network.
 *
 * `display` dresses the headline (celebrant / host names), `body` carries the
 * readable message, `accent` sets the eyebrow line and footer, and `meta` is
 * used for date, time and venue.
 */
export interface FontPairing {
  id: InvitationFont;
  name: string;
  description: string;
  display: string;
  body: string;
  accent: string;
  meta: string;
  displayWeight: number;
  displayStyle: 'normal' | 'italic';
  displayTransform: 'none' | 'uppercase';
  displaySpacing: string;
  accentSpacing: string;
  accentTransform: 'none' | 'uppercase';
}

const SANS = 'Inter, "Segoe UI", system-ui, -apple-system, sans-serif';
const GEORGIA = 'Georgia, "Times New Roman", "Palatino Linotype", serif';

export const FONT_PAIRINGS: FontPairing[] = [
  {
    id: 'elegant-serif',
    name: 'Elegant Serif',
    description: 'Bookish Georgia headline, quiet serif details.',
    display: `${GEORGIA}`,
    body: `"Palatino Linotype", "Book Antiqua", ${GEORGIA}`,
    accent: `"Palatino Linotype", ${GEORGIA}`,
    meta: `"Palatino Linotype", ${GEORGIA}`,
    displayWeight: 600,
    displayStyle: 'normal',
    displayTransform: 'none',
    displaySpacing: '-0.01em',
    accentSpacing: '0.28em',
    accentTransform: 'uppercase',
  },
  {
    id: 'modern-sans',
    name: 'Modern Sans Serif',
    description: 'Clean geometric sans from headline to footer.',
    display: SANS,
    body: SANS,
    accent: SANS,
    meta: SANS,
    displayWeight: 700,
    displayStyle: 'normal',
    displayTransform: 'none',
    displaySpacing: '-0.02em',
    accentSpacing: '0.24em',
    accentTransform: 'uppercase',
  },
  {
    id: 'script',
    name: 'Script / Calligraphy',
    description: 'Flowing script headline with a calm serif body.',
    display: '"Brush Script MT", "Segoe Script", "Lucida Handwriting", cursive',
    body: GEORGIA,
    accent: '"Segoe Script", "Brush Script MT", "Lucida Handwriting", cursive',
    meta: `"Palatino Linotype", ${GEORGIA}`,
    displayWeight: 400,
    displayStyle: 'normal',
    displayTransform: 'none',
    displaySpacing: '0.01em',
    accentSpacing: '0.14em',
    accentTransform: 'uppercase',
  },
  {
    id: 'handwritten',
    name: 'Handwritten',
    description: 'Personal handwritten headline over plain, legible copy.',
    display: '"Segoe Print", "Bradley Hand", "Comic Sans MS", cursive',
    body: 'Verdana, Geneva, "Segoe UI", sans-serif',
    accent: '"Segoe Print", "Comic Sans MS", cursive',
    meta: 'Verdana, Geneva, "Segoe UI", sans-serif',
    displayWeight: 600,
    displayStyle: 'normal',
    displayTransform: 'none',
    displaySpacing: '0.01em',
    accentSpacing: '0.1em',
    accentTransform: 'none',
  },
  {
    id: 'classic-wedding',
    name: 'Classic Wedding',
    description: 'Baskerville headline, small-caps details — formal and timeless.',
    display: 'Baskerville, "Baskerville Old Face", "Palatino Linotype", "Times New Roman", serif',
    body: 'Georgia, "Times New Roman", serif',
    accent: 'Baskerville, "Baskerville Old Face", Georgia, serif',
    meta: 'Baskerville, "Baskerville Old Face", Georgia, serif',
    displayWeight: 400,
    displayStyle: 'normal',
    displayTransform: 'none',
    displaySpacing: '0.02em',
    accentSpacing: '0.32em',
    accentTransform: 'uppercase',
  },
  {
    id: 'minimalist',
    name: 'Minimalist',
    description: 'Light grotesque type, wide tracking, nothing extra.',
    display: '"Helvetica Neue", Helvetica, Arial, sans-serif',
    body: '"Helvetica Neue", Helvetica, Arial, sans-serif',
    accent: '"Helvetica Neue", Helvetica, Arial, sans-serif',
    meta: '"Helvetica Neue", Helvetica, Arial, sans-serif',
    displayWeight: 300,
    displayStyle: 'normal',
    displayTransform: 'none',
    displaySpacing: '-0.02em',
    accentSpacing: '0.36em',
    accentTransform: 'uppercase',
  },
  {
    id: 'luxury-editorial',
    name: 'Luxury Editorial',
    description: 'High-contrast Didone headline with editorial serif copy.',
    display: 'Didot, "Bodoni MT", "Playfair Display", Georgia, serif',
    body: '"Book Antiqua", Palatino, Georgia, serif',
    accent: 'Didot, "Bodoni MT", "Playfair Display", Georgia, serif',
    meta: '"Book Antiqua", Palatino, Georgia, serif',
    displayWeight: 400,
    displayStyle: 'normal',
    displayTransform: 'none',
    displaySpacing: '0.01em',
    accentSpacing: '0.34em',
    accentTransform: 'uppercase',
  },
  {
    id: 'romantic',
    name: 'Romantic Typography',
    description: 'Italic Garamond headline with a soft script accent.',
    display: 'Garamond, "EB Garamond", "Palatino Linotype", serif',
    body: 'Garamond, "EB Garamond", Georgia, serif',
    accent: '"Segoe Script", "Brush Script MT", Garamond, cursive',
    meta: 'Garamond, "EB Garamond", Georgia, serif',
    displayWeight: 400,
    displayStyle: 'italic',
    displayTransform: 'none',
    displaySpacing: '0.01em',
    accentSpacing: '0.18em',
    accentTransform: 'uppercase',
  },
  {
    id: 'vintage',
    name: 'Vintage Typography',
    description: 'Copperplate headline, old-press body — letterpress charm.',
    display: 'Copperplate, "Copperplate Gothic Light", "Palatino Linotype", serif',
    body: '"Book Antiqua", Palatino, "Palatino Linotype", serif',
    accent: 'Copperplate, "Copperplate Gothic Light", Georgia, serif',
    meta: '"Book Antiqua", Palatino, Georgia, serif',
    displayWeight: 400,
    displayStyle: 'normal',
    displayTransform: 'uppercase',
    displaySpacing: '0.08em',
    accentSpacing: '0.3em',
    accentTransform: 'uppercase',
  },
  {
    id: 'modern-elegant',
    name: 'Modern Elegant',
    description: 'Warm humanist sans with refined uppercase details.',
    display: 'Optima, Candara, "Gill Sans", "Segoe UI", sans-serif',
    body: 'Candara, "Segoe UI", "Gill Sans", sans-serif',
    accent: 'Optima, Candara, "Gill Sans", "Segoe UI", sans-serif',
    meta: 'Candara, "Segoe UI", "Gill Sans", sans-serif',
    displayWeight: 500,
    displayStyle: 'normal',
    displayTransform: 'none',
    displaySpacing: '0.01em',
    accentSpacing: '0.3em',
    accentTransform: 'uppercase',
  },
  /*
   * The families below complete the library by classification: slab, mono,
   * condensed, display, geometric, neo-grotesque, book serif and blackletter.
   * Every stack starts with faces shipped on Windows or macOS, so the voice a
   * template picks is the voice that renders and exports.
   */
  {
    id: 'slab-serif',
    name: 'Slab Serif',
    description: 'Heavy slab serifs — sturdy, editorial and very readable.',
    display: 'Rockwell, "Roboto Slab", "Bookman Old Style", "Courier New", serif',
    body: '"Bookman Old Style", Rockwell, Georgia, serif',
    accent: 'Rockwell, "Bookman Old Style", "Courier New", serif',
    meta: '"Bookman Old Style", Georgia, serif',
    displayWeight: 700,
    displayStyle: 'normal',
    displayTransform: 'none',
    displaySpacing: '-0.01em',
    accentSpacing: '0.2em',
    accentTransform: 'uppercase',
  },
  {
    id: 'monospace',
    name: 'Monospace / Typewriter',
    description: 'Fixed-width typewriter letters for a telegram feel.',
    display: '"Courier New", Courier, "Lucida Console", ui-monospace, monospace',
    body: '"Courier New", Courier, ui-monospace, monospace',
    accent: '"Courier New", Courier, ui-monospace, monospace',
    meta: '"Courier New", Courier, ui-monospace, monospace',
    displayWeight: 700,
    displayStyle: 'normal',
    displayTransform: 'uppercase',
    displaySpacing: '0.06em',
    accentSpacing: '0.18em',
    accentTransform: 'uppercase',
  },
  {
    id: 'condensed-sans',
    name: 'Condensed Sans',
    description: 'Narrow, tall sans — fits long names on one line.',
    display: '"Arial Narrow", "Helvetica Neue Condensed", "Roboto Condensed", Arial, sans-serif',
    body: '"Arial Narrow", Arial, "Helvetica Neue", sans-serif',
    accent: '"Arial Narrow", Arial, sans-serif',
    meta: '"Arial Narrow", Arial, sans-serif',
    displayWeight: 700,
    displayStyle: 'normal',
    displayTransform: 'uppercase',
    displaySpacing: '0.04em',
    accentSpacing: '0.26em',
    accentTransform: 'uppercase',
  },
  {
    id: 'poster-display',
    name: 'Bold Poster Display',
    description: 'Blocky poster letters for a loud, modern invitation.',
    display: 'Impact, Haettenschweiler, "Arial Black", "Franklin Gothic Heavy", sans-serif',
    body: 'Arial, Helvetica, "Liberation Sans", sans-serif',
    accent: 'Impact, Haettenschweiler, "Arial Black", sans-serif',
    meta: 'Arial, Helvetica, sans-serif',
    displayWeight: 400,
    displayStyle: 'normal',
    displayTransform: 'uppercase',
    displaySpacing: '0.02em',
    accentSpacing: '0.14em',
    accentTransform: 'uppercase',
  },
  {
    id: 'geometric-sans',
    name: 'Geometric Sans',
    description: 'Round geometric shapes — Futura-style clarity.',
    display: '"Century Gothic", Futura, "Avenir Next", "Trebuchet MS", sans-serif',
    body: '"Century Gothic", "Trebuchet MS", "Segoe UI", sans-serif',
    accent: '"Century Gothic", Futura, "Trebuchet MS", sans-serif',
    meta: '"Trebuchet MS", "Segoe UI", sans-serif',
    displayWeight: 500,
    displayStyle: 'normal',
    displayTransform: 'none',
    displaySpacing: '0.02em',
    accentSpacing: '0.28em',
    accentTransform: 'uppercase',
  },
  {
    id: 'classic-sans',
    name: 'Classic Sans',
    description: 'The dependable Arial/Helvetica voice — clean and neutral.',
    display: 'Arial, Helvetica, "Liberation Sans", sans-serif',
    body: 'Arial, Helvetica, "Liberation Sans", sans-serif',
    accent: 'Arial, Helvetica, "Liberation Sans", sans-serif',
    meta: 'Arial, Helvetica, "Liberation Sans", sans-serif',
    displayWeight: 700,
    displayStyle: 'normal',
    displayTransform: 'none',
    displaySpacing: '-0.015em',
    accentSpacing: '0.24em',
    accentTransform: 'uppercase',
  },
  {
    id: 'traditional-serif',
    name: 'Traditional Serif',
    description: 'Times-style book serif — formal and familiar.',
    display: '"Times New Roman", Times, "Liberation Serif", serif',
    body: '"Times New Roman", Times, "Liberation Serif", serif',
    accent: '"Times New Roman", Times, serif',
    meta: '"Times New Roman", Times, serif',
    displayWeight: 700,
    displayStyle: 'normal',
    displayTransform: 'none',
    displaySpacing: '0em',
    accentSpacing: '0.3em',
    accentTransform: 'uppercase',
  },
  {
    id: 'blackletter',
    name: 'Blackletter / Gothic',
    description: 'Ornate gothic capitals for a dramatic, old-world look.',
    display: '"Old English Text MT", "Blackadder ITC", "UnifrakturCook", fantasy, serif',
    body: 'Garamond, "EB Garamond", Georgia, serif',
    accent: '"Old English Text MT", "Blackadder ITC", Garamond, serif',
    meta: 'Garamond, Georgia, serif',
    displayWeight: 400,
    displayStyle: 'normal',
    displayTransform: 'none',
    displaySpacing: '0.02em',
    accentSpacing: '0.16em',
    accentTransform: 'uppercase',
  },
];

/**
 * Designs saved before font pairings existed stored only `display` (serif) or
 * `sans`. They keep working and simply map to the closest new pairing.
 */
const LEGACY_FONTS: Record<string, InvitationFont> = {
  display: 'elegant-serif',
  sans: 'modern-sans',
};

export const DEFAULT_FONT_PAIRING_ID: InvitationFont = 'elegant-serif';

export function getFontPairing(font: InvitationFont | string | null | undefined): FontPairing {
  const id = font ? (LEGACY_FONTS[font] ?? font) : DEFAULT_FONT_PAIRING_ID;
  return (
    FONT_PAIRINGS.find((pairing) => pairing.id === id) ??
    FONT_PAIRINGS.find((pairing) => pairing.id === DEFAULT_FONT_PAIRING_ID)!
  );
}

import { describe, expect, it } from 'vitest';
import { INVITATION_PRESETS } from './presets';
import { DEFAULT_FONT_PAIRING_ID, FONT_PAIRINGS, getFontPairing } from './fonts';

/*
 * Requirement: invitation templates must not all share one typeface. Each
 * preset owns a distinct pairing, and the designer offers the full list.
 */
describe('invitation typography', () => {
  it('offers a typeface for every font classification', () => {
    expect(FONT_PAIRINGS).toHaveLength(27);
    expect(FONT_PAIRINGS.map((pairing) => pairing.name)).toEqual([
      'Elegant Serif',
      'Modern Sans Serif',
      'Script / Calligraphy',
      'Handwritten',
      'Classic Wedding',
      'Minimalist',
      'Luxury Editorial',
      'Romantic Typography',
      'Vintage Typography',
      'Modern Elegant',
      'Slab Serif',
      'Monospace / Typewriter',
      'Condensed Sans',
      'Bold Poster Display',
      'Geometric Sans',
      'Classic Sans',
      'Traditional Serif',
      'Blackletter / Gothic',
      'Book Antiqua Serif',
      'Century Schoolbook',
      'Cambria',
      'Constantia',
      'Perpetua',
      'Charter',
      'Iowan Old Style',
      'Hoefler Text',
      'Bookman',
    ]);
  });

  it('keeps every typeface id unique so the designer can select all of them', () => {
    const ids = FONT_PAIRINGS.map((pairing) => pairing.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('gives every template its own distinct font combination', () => {
    const fonts = INVITATION_PRESETS.map((preset) => preset.font);

    for (const font of fonts) {
      expect(FONT_PAIRINGS.some((pairing) => pairing.id === font)).toBe(true);
    }

    expect(new Set(fonts).size).toBe(INVITATION_PRESETS.length);
  });

  it('defines a complete stack for every text role', () => {
    for (const pairing of FONT_PAIRINGS) {
      for (const role of [pairing.display, pairing.body, pairing.accent, pairing.meta]) {
        expect(role.trim()).not.toBe('');
      }
      // Local stacks only: the canvas is exported with `skipFonts: true`, so a
      // remote webfont would silently fall back in the download.
      expect(pairing.display + pairing.body + pairing.accent + pairing.meta).not.toMatch(/https?:/);
    }
  });

  it('maps legacy designs onto the closest pairing', () => {
    expect(getFontPairing('display').id).toBe('elegant-serif');
    expect(getFontPairing('sans').id).toBe('modern-sans');
    expect(getFontPairing(null).id).toBe(DEFAULT_FONT_PAIRING_ID);
    expect(getFontPairing('not-a-font').id).toBe(DEFAULT_FONT_PAIRING_ID);
  });
});

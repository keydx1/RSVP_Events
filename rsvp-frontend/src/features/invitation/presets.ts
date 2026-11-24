import type { Event, InvitationDesign } from '@/types/models';

export interface InvitationPreset {
  id: string;
  name: string;
  description: string;
  subtitle: string;
  message: string;
  footer: string;
  palette: InvitationDesign['palette'];
  font: InvitationDesign['font'];
  align: InvitationDesign['align'];
  ornament: InvitationDesign['ornament'];
}

/**
 * Neutral sample details used wherever a design is edited or shown on its own
 * (the Templates gallery and the standalone editor), so a template can be
 * previewed and downloaded without picking an event first.
 */
export const SAMPLE_EVENT: Event = {
  id: 0,
  organizer_id: 0,
  category_id: null,
  theme_id: null,
  template_id: null,
  title: 'Ana & Miguel',
  slug: 'ana-and-miguel',
  description: null,    banner_path: null,
    banner: null,
    plus_ones_enabled: false,
    max_companions: 2,
  venue_name: 'Garden Pavilion',
  venue_address: 'Tagaytay',
  starts_at: '2027-02-14T15:00:00+08:00',
  ends_at: null,
  rsvp_deadline: null,
  capacity: null,
  visibility: 'public',
  status: 'published',
  settings: {},
  rsvp_open: true,
  is_over: false,
  created_at: null,
};

/**
 * Ten ready-made designs. Each is a full set of decisions (palette, type,
 * alignment, ornament, default copy) so picking one gives an instant, finished
 * invitation — then every value stays editable in the designer.
 *
 * Every template has its own font pairing from `fonts.ts`, so no two designs
 * share a typographic identity.
 */
export const INVITATION_PRESETS: InvitationPreset[] = [
  {
    id: 'garden',
    name: 'Garden Classic',
    description: 'Centred serif with a fine double frame.',
    subtitle: 'You are invited',
    message: 'Join us for an afternoon of good food, warm company and a celebration worth dressing up for.',
    footer: 'We would be delighted to have you with us.',
    palette: {
      bg: '#F3F7F1',
      ink: '#1B2A22',
      muted: '#5E6E63',
      primary: '#0E7B54',
      accent: '#C8A96A',
    },
    font: 'classic-wedding',
    align: 'center',
    ornament: 'frame',
  },
  {
    id: 'modern',
    name: 'Modern Editorial',
    description: 'Bold left-aligned type with an accent band.',
    subtitle: 'An invitation',
    message: 'One evening, one guest list, one very good reason to celebrate. We hope you can make it.',
    footer: 'Please respond by the RSVP deadline.',
    palette: {
      bg: '#FCFBF7',
      ink: '#111111',
      muted: '#6B6B6B',
      primary: '#171717',
      accent: '#3B7DD8',
    },
    font: 'modern-sans',
    align: 'left',
    ornament: 'band',
  },
  {
    id: 'blush',
    name: 'Blush Romance',
    description: 'Soft circles, serif headline, warm pink.',
    subtitle: 'Together with joy',
    message: 'A little celebration of love, laughter and the people who make it all worthwhile.',
    footer: 'With love and gratitude.',
    palette: {
      bg: '#FDF2F4',
      ink: '#3A1E27',
      muted: '#7A5A64',
      primary: '#A33A6C',
      accent: '#D9A3B6',
    },
    font: 'romantic',
    align: 'center',
    ornament: 'dots',
  },
  {
    id: 'midnight',
    name: 'Midnight Gold',
    description: 'Dark, elegant and quietly luxurious.',
    subtitle: 'You are warmly invited',
    message: 'An evening of celebration under the lights. Join us for a night to remember.',
    footer: 'Black tie optional.',
    palette: {
      bg: '#101A17',
      ink: '#F6F1E4',
      muted: '#B9C4BC',
      primary: '#D8B56A',
      accent: '#7FD1AE',
    },
    font: 'luxury-editorial',
    align: 'center',
    ornament: 'line',
  },
  {
    id: 'coastal',
    name: 'Coastal Calm',
    description: 'Airy blue palette with a clean top band.',
    subtitle: 'Please join us',
    message: 'Sun, sea air and a table full of friends. Come as you are and stay for the sunset.',
    footer: 'Kindly reply before the deadline.',
    palette: {
      bg: '#F1F6FA',
      ink: '#10222E',
      muted: '#5A7080',
      primary: '#2A5DA8',
      accent: '#7BB8C9',
    },
    font: 'minimalist',
    align: 'center',
    ornament: 'band',
  },
  {
    id: 'calligraphy',
    name: 'Calligraphy Script',
    description: 'Flowing script headline on warm ivory.',
    subtitle: 'With joyful hearts',
    message: 'We would love for you to join us as we celebrate this special day together.',
    footer: 'Your presence is our present.',
    palette: {
      bg: '#FBF6EE',
      ink: '#2E2620',
      muted: '#6E6054',
      primary: '#8A5A2B',
      accent: '#C9A227',
    },
    font: 'script',
    align: 'center',
    ornament: 'frame',
  },
  {
    id: 'handwritten',
    name: 'Handwritten Note',
    description: 'Personal handwritten headline with a plain, readable body.',
    subtitle: 'A little note for you',
    message: 'Come as you are, bring your appetite and stay for the stories. We saved you a seat.',
    footer: 'See you there!',
    palette: {
      bg: '#FFF9F2',
      ink: '#2B2B2B',
      muted: '#635F58',
      primary: '#B4552D',
      accent: '#E0B08B',
    },
    font: 'handwritten',
    align: 'left',
    ornament: 'none',
  },
  {
    id: 'vintage',
    name: 'Vintage Press',
    description: 'Letterpress copperplate with an aged paper palette.',
    subtitle: 'You are cordially invited',
    message: 'Please join us for an evening of celebration, supper and good company.',
    footer: 'Kindly reply at your earliest convenience.',
    palette: {
      bg: '#F6EFE1',
      ink: '#2B241B',
      muted: '#6B5D4A',
      primary: '#6B4A2B',
      accent: '#A88A5C',
    },
    font: 'vintage',
    align: 'center',
    ornament: 'line',
  },
  {
    id: 'modern-elegant',
    name: 'Modern Elegant',
    description: 'Warm humanist sans with refined uppercase details.',
    subtitle: 'An evening to remember',
    message: 'Join us for a beautifully simple celebration of everything worth raising a glass to.',
    footer: 'We look forward to celebrating with you.',
    palette: {
      bg: '#F7F4EF',
      ink: '#22201D',
      muted: '#66605A',
      primary: '#3F4A3C',
      accent: '#B9A88A',
    },
    font: 'modern-elegant',
    align: 'left',
    ornament: 'band',
  },
  {
    id: 'elegant-suite',
    name: 'Elegant Suite',
    description: 'Bookish serif, balanced spacing, understated and formal.',
    subtitle: 'Please join us',
    message: 'A gathering of family and friends to mark a day we will always remember.',
    footer: 'With warm regards.',
    palette: {
      bg: '#F4F5F1',
      ink: '#1F2420',
      muted: '#5C635C',
      primary: '#2F4A3D',
      accent: '#9BAE9E',
    },
    font: 'elegant-serif',
    align: 'center',
    ornament: 'frame',
  },
];

export function findPreset(id: string): InvitationPreset {
  return INVITATION_PRESETS.find((preset) => preset.id === id) ?? INVITATION_PRESETS[0];
}

/** Human label for a saved design's preset, including the blank canvas. */
export function presetLabel(id: string): string {
  return id === 'custom' ? 'Custom design' : findPreset(id).name;
}

/** Build a finished design for one event from a preset. */
export function createDesignFromPreset(presetId: string, event: Event): InvitationDesign {
  const preset = findPreset(presetId);

  return {
    preset: preset.id,
    headline: event.title,
    subtitle: preset.subtitle,
    message: event.description?.trim()
      ? event.description.trim().slice(0, 320)
      : preset.message,
    footer: preset.footer,
    palette: { ...preset.palette },
    font: preset.font,
    align: preset.align,
    ornament: preset.ornament,
    // New designs start in portrait with no photo; both stay editable.
    orientation: 'portrait',
    photo: null,
  };
}

/**
 * A neutral starting point for the "New template" flow: no ornament and plain
 * type, so the organizer's own wording, colours and photo define the design.
 */
export function createBlankDesign(event: Event): InvitationDesign {
  return {
    preset: 'custom',
    headline: event.title,
    subtitle: 'You are invited',
    message: 'Add your own message, then upload a photo to make it yours.',
    footer: 'We hope to see you there.',
    palette: {
      bg: '#FFFFFF',
      ink: '#1B1B1B',
      muted: '#5E5E5E',
      primary: '#1F5C46',
      accent: '#C8A96A',
    },
    font: 'modern-sans',
    align: 'center',
    ornament: 'none',
    orientation: 'portrait',
    photo: null,
  };
}

/** Decorative stickers offered by the designer and the new-template flow. */
export const STICKERS = ['✦', '❦', '✿', '❀', '❤', '☘', '✧', '❁', '☾', '✵'];

/** Shape presets for the freeform layer. */
export const SHAPE_PRESETS = ['rectangle', 'circle', 'line', 'frame'] as const;

/** Palettes offered as one-click recolours of any design. */
export const PALETTE_SWATCHES: Array<{ name: string; palette: InvitationDesign['palette'] }> = [
  {
    name: 'Garden',
    palette: { bg: '#F3F7F1', ink: '#1B2A22', muted: '#5E6E63', primary: '#0E7B54', accent: '#C8A96A' },
  },
  {
    name: 'Blush',
    palette: { bg: '#FDF2F4', ink: '#3A1E27', muted: '#7A5A64', primary: '#A33A6C', accent: '#D9A3B6' },
  },
  {
    name: 'Midnight',
    palette: { bg: '#101A17', ink: '#F6F1E4', muted: '#B9C4BC', primary: '#D8B56A', accent: '#7FD1AE' },
  },
  {
    name: 'Coastal',
    palette: { bg: '#F1F6FA', ink: '#10222E', muted: '#5A7080', primary: '#2A5DA8', accent: '#7BB8C9' },
  },
  {
    name: 'Terracotta',
    palette: { bg: '#FBF1EA', ink: '#31201A', muted: '#7C6157', primary: '#B4552D', accent: '#E0B08B' },
  },
];

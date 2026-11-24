import { CATALOG_EVENT_TYPES } from './catalog';

/** Symbols that suit any invitation. */
export const GENERAL_STICKERS = [
  '✦', '❦', '✿', '❀', '❤', '☘', '✧', '❁', '☾', '✵',
  '★', '☆', '✶', '✷', '✸', '✹', '✺', '❋', '❖', '◈',
];

/**
 * Sticker library for Elements & layers: one themed set for every event type
 * in the catalog design set (30 types), plus the general set above.
 *
 * Every set uses the same text symbols as the general set, so a sticker takes
 * whatever colour is picked for it instead of carrying its own emoji colours.
 */
const EVENT_STICKERS: Record<string, string[]> = {
  wedding: [
    '♡', '❦', '⚭', '✿', '☙', '❧', '✧',
    '♥', '❀', '❁', '✦', '✵', '☘', '✤', '✥', '✾', '❃',
  ],
  birthday: [
    '★', '✦', '✧', '☀', '♪', '❀', '✿',
    '♫', '♬', '✶', '✷', '✵', '❋', '❁', '☆', '✺', '◈',
  ],
  debut: [
    '♛', '♕', '✦', '❀', '❁', '☾', '✧',
    '♥', '♡', '✶', '✷', '✵', '❋', '☙', '❧', '✿', '★',
  ],
  graduation: [
    '✎', '✒', '★', '✦', '❖', '✧', '✿',
    '✐', '✑', '♛', '♕', '❋', '✵', '✶', '✺', '◈', '▤',
  ],
  anniversary: [
    '♥', '♡', '❦', '✿', '☙', '✦', '✧',
    '⚭', '❧', '❀', '❁', '✾', '✵', '✶', '❋', '☘', '✤',
  ],
  engagement: [
    '♡', '⚭', '❦', '✦', '❀', '☙', '✧',
    '♥', '❧', '✿', '❁', '✾', '☘', '✵', '✶', '✤', '✥',
  ],
  'baby-shower': [
    '☁', '☾', '★', '✿', '♡', '✧', '❀',
    '☆', '✦', '✵', '❁', '☘', '✶', '✷', '❋', '☻', '☺',
  ],
  'bridal-shower': [
    '❀', '✿', '❦', '♡', '✦', '☙', '✧',
    '♥', '❁', '✾', '❧', '☘', '✵', '✶', '✤', '✥', '❃',
  ],
  baptism: [
    '✞', '☩', '✝', '☾', '✦', '✧', '❀',
    '✟', '✠', '✿', '♡', '☘', '✵', '✶', '❁', '✤', '✥',
  ],
  reunion: [
    '☺', '♪', '✿', '♡', '✦', '☘', '✧',
    '☻', '♫', '♬', '★', '☆', '❀', '❁', '✵', '✶', '❋',
  ],
  'family-gathering': [
    '☀', '☘', '❀', '✿', '♡', '✦', '✧',
    '☁', '☾', '★', '☆', '❁', '✵', '✶', '❋', '☺', '♪',
  ],
  christmas: [
    '❄', '❅', '❆', '★', '✦', '✧', '❁',
    '☆', '✵', '✶', '✷', '❋', '❖', '◈', '✿', '❀', '✾',
  ],
  'new-year': [
    '★', '✦', '✧', '✵', '❋', '☾', '♪',
    '☆', '✶', '✷', '✸', '✹', '✺', '✻', '✼', '❖', '◈',
  ],
  halloween: [
    '☾', '☠', '✦', '✧', '✵', '❋', '★',
    '☽', '✶', '✷', '✺', '❖', '◈', '♠', '♣', '♦', '☻',
  ],
  valentines: [
    '♥', '♡', '❦', '✿', '❀', '✧', '☙',
    '❁', '✾', '❧', '✦', '✵', '✶', '☘', '✤', '✥', '❃',
  ],
  'corporate-meeting': [
    '▣', '▤', '▥', '▦', '▧', '✎', '✒',
    '▨', '▩', '░', '▒', '▓', '■', '□', '▪', '▫', '⌘',
  ],
  'business-conference': [
    '✎', '✒', '▣', '▦', '◈', '✦', '✧',
    '▤', '▥', '▧', '▨', '▩', '░', '■', '□', '⌘', '✉',
  ],
  seminar: [
    '✎', '✒', '☏', '▣', '◈', '✦', '✧',
    '✆', '✉', '☐', '▤', '▦', '░', '▒', '■', '□', '⌘',
  ],
  workshop: [
    '✂', '✎', '✒', '▣', '⚒', '⚙', '✦',
    '✁', '✃', '✄', '▤', '▦', '░', '▒', '⌘', '◈', '✧',
  ],
  'team-building': [
    '⚑', '⚐', '⚔', '⚖', '⚙', '✦', '✧',
    '★', '☆', '♦', '♠', '♣', '♥', '▲', '▶', '◈', '➤',
  ],
  'product-launch': [
    '✈', '✦', '✧', '✵', '❋', '★', '◈',
    '➤', '➢', '➣', '➥', '➦', '☆', '✶', '✷', '✸', '✹',
  ],
  awarding: [
    '★', '✦', '✧', '❖', '❁', '♛', '☙',
    '☆', '✵', '✶', '❋', '✺', '♕', '♥', '✤', '✥', '◈',
  ],
  'school-program': [
    '✎', '✒', '★', '✦', '❖', '♪', '✧',
    '✐', '✑', '♫', '♬', '☆', '✵', '✶', '◈', '▣', '♛',
  ],
  sports: [
    '♠', '♣', '♥', '♦', '★', '✦', '✧',
    '♤', '♧', '♡', '♢', '⚑', '⚐', '⚔', '☆', '✶', '◈',
  ],
  concert: [
    '♪', '♫', '♩', '♬', '♭', '♯', '✦',
    '♮', '★', '☆', '✵', '❋', '✶', '✷', '✸', '✹', '✺',
  ],
  'music-festival': [
    '♫', '♬', '♩', '♪', '✵', '❋', '✦',
    '♭', '♯', '♮', '★', '☆', '✶', '✷', '✸', '✹', '✺',
  ],
  charity: [
    '♡', '☘', '✿', '❀', '✦', '✧', '☙',
    '♥', '❦', '❧', '❁', '✾', '✵', '✶', '✤', '✥', '❋',
  ],
  fundraising: [
    '♡', '☘', '✿', '❀', '✦', '✧', '❖',
    '♥', '❦', '❧', '❁', '✾', '✵', '✶', '✤', '✥', '◈',
  ],
  religious: [
    '✞', '☩', '✝', '☾', '✦', '✧', '❀',
    '✟', '✠', '✿', '♡', '☘', '✵', '✶', '❁', '✤', '✥',
  ],
  'grand-opening': [
    '✂', '★', '✦', '✧', '✵', '❋', '☙',
    '✁', '✃', '✄', '☆', '✶', '✷', '✸', '✹', '✺', '◈',
  ],
};

export interface StickerSet {
  id: string;
  name: string;
  stickers: string[];
}

/** General first, then one set for every event type in the catalog. */
export const STICKER_SETS: StickerSet[] = [
  { id: 'general', name: 'General', stickers: GENERAL_STICKERS },
  ...CATALOG_EVENT_TYPES.map((type) => ({
    id: type.id,
    name: type.name,
    stickers: EVENT_STICKERS[type.id] ?? GENERAL_STICKERS,
  })),
];

/** Stickers for a set id, falling back to the general library. */
export function stickersForSet(id: string): string[] {
  return STICKER_SETS.find((set) => set.id === id)?.stickers ?? GENERAL_STICKERS;
}

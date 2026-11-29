import { describe, expect, it } from 'vitest';
import { FONT_PAIRINGS } from './fonts';
import {
  CATALOG_COPY,
  CATALOG_EVENT_TYPES,
  CATALOG_PALETTES,
  CATALOG_TEMPLATES,
  catalogPreviewEvent,
  catalogTemplatesFor,
  createDesignFromCatalogTemplate,
  findCatalogTemplate,
  searchCatalog,
} from './catalog';

const EVENT_TYPE_IDS = [
  'wedding',
  'birthday',
  'debut',
  'graduation',
  'anniversary',
  'engagement',
  'baby-shower',
  'bridal-shower',
  'baptism',
  'reunion',
  'family-gathering',
  'christmas',
  'new-year',
  'halloween',
  'valentines',
  'corporate-meeting',
  'business-conference',
  'seminar',
  'workshop',
  'team-building',
  'product-launch',
  'awarding',
  'school-program',
  'sports',
  'concert',
  'music-festival',
  'charity',
  'fundraising',
  'religious',
  'grand-opening',
];

const FONT_IDS = FONT_PAIRINGS.map((pairing) => pairing.id);

describe('invitation catalog', () => {
  it('defines 30 event types in catalog order', () => {
    expect(CATALOG_EVENT_TYPES).toHaveLength(30);
    expect(CATALOG_EVENT_TYPES.map((type) => type.id)).toEqual(EVENT_TYPE_IDS);
    expect(new Set(CATALOG_EVENT_TYPES.map((type) => type.id)).size).toBe(30);

    for (const type of CATALOG_EVENT_TYPES) {
      expect(type.designCount).toBe(16);
    }
  });

  it('covers every event type with exactly sixteen designs and default copy', () => {
    expect(CATALOG_TEMPLATES).toHaveLength(480);

    for (const type of CATALOG_EVENT_TYPES) {
      const designs = catalogTemplatesFor(type.id);
      expect(designs).toHaveLength(16);
      expect(new Set(designs.map((design) => design.name)).size).toBe(16);
      expect(new Set(designs.map((design) => design.sample.headline)).size).toBe(16);
      expect(CATALOG_COPY[type.id]).toBeDefined();
    }
  });

  it('leaves the PDF catalog mockup designs out of every event type', () => {
    expect(findCatalogTemplate('wedding-01')).toBeUndefined();
    expect(findCatalogTemplate('grand-opening-05')).toBeUndefined();

    for (const type of CATALOG_EVENT_TYPES) {
      const numbers = catalogTemplatesFor(type.id).map((item) => item.designNo);
      expect(numbers).toEqual([6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21]);
    }
  });

  it('derives unique, stable ids from the event type and design number', () => {
    const ids = CATALOG_TEMPLATES.map((item) => item.id);

    expect(new Set(ids).size).toBe(ids.length);
    for (const item of CATALOG_TEMPLATES) {
      expect(item.id).toMatch(/^[a-z-]+-(0[6-9]|1[0-9]|2[01])$/);
      expect(item.id).toBe(`${item.eventType}-${String(item.designNo).padStart(2, '0')}`);
    }
  });

  it('only references registered palettes, fonts, ornaments and layouts', () => {
    for (const item of CATALOG_TEMPLATES) {
      expect(CATALOG_PALETTES[item.palette]).toBeDefined();
      expect(FONT_IDS).toContain(item.font);
      expect(['center', 'left']).toContain(item.align);
      expect(['frame', 'band', 'dots', 'line', 'none']).toContain(item.ornament);
      expect(['portrait', 'landscape']).toContain(item.orientation);
    }
  });

  it('keeps copy inside the API limits', () => {
    for (const item of CATALOG_TEMPLATES) {
      const copy = CATALOG_COPY[item.eventType];

      expect(item.name.length).toBeLessThanOrEqual(120);
      expect(item.sample.headline.length).toBeLessThanOrEqual(160);
      expect(item.sample.tagline.length).toBeLessThanOrEqual(160);
      expect(item.sample.venue.length).toBeLessThanOrEqual(160);
      expect(copy.message.length).toBeLessThanOrEqual(800);
      expect(copy.footer.length).toBeLessThanOrEqual(240);
    }
  });

  it('stores local data only, with no remote images or fonts', () => {
    expect(
      JSON.stringify({
        eventTypes: CATALOG_EVENT_TYPES,
        copy: CATALOG_COPY,
        palettes: CATALOG_PALETTES,
        templates: CATALOG_TEMPLATES,
      }),
    ).not.toMatch(/https?:\/\//);
  });

  it('preserves the exact titles and sample names from the source', () => {
    const first = findCatalogTemplate('wedding-06');
    const last = findCatalogTemplate('grand-opening-15');

    expect(first?.name.length).toBeGreaterThan(0);
    expect(first?.sample.headline).toBe('BIANCA & RAFAEL');
    expect(last?.name).toBe('Cream and Fern Elegant Grand Opening Invitation');
    expect(last?.designNo).toBe(15);
  });

  it('gives every event type its own additional designs', () => {
    const signatures = CATALOG_TEMPLATES.map((item) =>
      [item.palette, item.font, item.ornament, item.align, item.orientation].join('|'),
    );
    expect(new Set(signatures).size).toBe(CATALOG_TEMPLATES.length);

    for (const type of CATALOG_EVENT_TYPES) {
      const designs = catalogTemplatesFor(type.id);
      expect(new Set(designs.map((design) => design.palette)).size).toBe(16);
      expect(new Set(designs.map((design) => design.font)).size).toBe(16);
      expect(new Set(designs.map((design) => design.name)).size).toBe(16);
    }
  });

  it('ships an ivory-and-olive reference edition for every event type', () => {
    for (const type of CATALOG_EVENT_TYPES) {
      const reference = findCatalogTemplate(`${type.id}-21`);

      expect(reference).toBeDefined();
      expect(reference?.name).toBe(`Ivory and Olive ${type.name} Invitation`);
      expect(reference?.palette).toBe(`olive-${type.id}`);
      expect(reference?.align).toBe('center');
      expect(reference?.ornament).toBe('frame');
      expect(reference?.orientation).toBe('portrait');

      // The reference edition never repeats another design's typeface.
      const fonts = catalogTemplatesFor(type.id).map((item) => item.font);
      expect(new Set(fonts).size).toBe(16);
    }
  });

  it('sets every catalog design in serif type, like the reference invitation', () => {
    const serifVoices = [
      'elegant-serif',
      'classic-wedding',
      'luxury-editorial',
      'romantic',
      'vintage',
      'traditional-serif',
      'slab-serif',
      'book-antiqua',
      'century-schoolbook',
      'cambria-serif',
      'constantia-serif',
      'perpetua-serif',
      'charter-serif',
      'iowan-serif',
      'hoefler-serif',
      'bookman-serif',
    ];

    for (const item of CATALOG_TEMPLATES) {
      expect(serifVoices).toContain(item.font);
    }
  });

  it('adds five signature designs per event type, ready for both orientations', () => {
    for (const type of CATALOG_EVENT_TYPES) {
      const signatures = catalogTemplatesFor(type.id).filter(
        (item) => item.designNo >= 16 && item.designNo <= 20,
      );

      expect(signatures).toHaveLength(5);
      expect(new Set(signatures.map((item) => item.name)).size).toBe(5);

      // The same design reflows for portrait and landscape, so each set ships
      // in both frames.
      const orientations = new Set(signatures.map((item) => item.orientation));
      expect(orientations.has('portrait')).toBe(true);
      expect(orientations.has('landscape')).toBe(true);

      for (const item of signatures) {
        expect(item.name.endsWith('Invitation')).toBe(true);
        expect(['frame', 'band', 'dots', 'line', 'none']).toContain(item.ornament);
        expect(['center', 'left']).toContain(item.align);
      }
    }
  });

  it('finds templates and previews them with sample event details', () => {
    const item = findCatalogTemplate('wedding-06');
    expect(item).toBeDefined();
    expect(findCatalogTemplate('not-a-design')).toBeUndefined();
    expect(findCatalogTemplate(null)).toBeUndefined();

    const preview = catalogPreviewEvent(item!);
    expect(preview.title).toBe('BIANCA & RAFAEL');
    expect(preview.venue_name).toBe('THE GARDEN PAVILION');
    expect(preview.starts_at).toBe('2027-06-12T15:00:00+08:00');

    const design = createDesignFromCatalogTemplate(item!, preview);
    expect(design.preset).toBe('wedding-06');
    expect(design.headline).toBe('BIANCA & RAFAEL');
    expect(design.subtitle).toBe('SAVE THE DATE');
    expect(design.palette).toEqual(CATALOG_PALETTES[item!.palette]);
    expect(design.orientation).toBe(item!.orientation);
    // Every block of the editable design stays visible, so the organizer can
    // retype it instead of working around a bitmap.
    expect(design.hidden_text_fields).toBeUndefined();
    expect(design.message.length).toBeGreaterThan(0);
    expect(design.footer.length).toBeGreaterThan(0);
  });

  it('searches titles, sample copy, venues and event-type names', () => {
    expect(searchCatalog('')).toEqual([]);
    expect(searchCatalog('   ')).toEqual([]);

    const gold = searchCatalog('gold');
    expect(gold.length).toBeGreaterThan(1);
    for (const item of gold) {
      const type = CATALOG_EVENT_TYPES.find((entry) => entry.id === item.eventType);
      const haystack = [
        item.name,
        item.sample.headline,
        item.sample.tagline,
        item.sample.venue,
        item.eventType,
        type?.name ?? '',
      ]
        .join(' ')
        .toLowerCase();
      expect(haystack).toContain('gold');
    }

    expect(searchCatalog('bianca').map((item) => item.id)).toContain('wedding-06');
    expect(searchCatalog('baby shower').length).toBeGreaterThan(0);
  });
});

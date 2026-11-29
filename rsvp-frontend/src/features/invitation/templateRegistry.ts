import type { Event, InvitationDesign } from '@/types/models';
import {
  CATALOG_EVENT_TYPES,
  createDesignFromCatalogTemplate,
  findCatalogTemplate,
} from './catalog';
import {
  INVITATION_PRESETS,
  createBlankDesign,
  createDesignFromPreset,
  findPreset,
} from './presets';

/**
 * The single join point between the invitation catalog and the original ten
 * presets. Keeping both lookups here avoids a circular import between the two
 * data modules and gives the designer one way to resolve any starter id.
 */
export function resolveStarter(id: string | null | undefined, event: Event): InvitationDesign {
  const key = id ?? 'garden';
  const item = findCatalogTemplate(key);
  if (item) return createDesignFromCatalogTemplate(item, event);

  if (key === 'custom') return createBlankDesign(event);

  return createDesignFromPreset(
    INVITATION_PRESETS.some((preset) => preset.id === key) ? key : 'garden',
    event,
  );
}

export function starterLabel(id: string | null | undefined): string {
  if (!id || id === 'custom') return 'Custom design';

  const item = findCatalogTemplate(id);
  if (item) return item.name;

  return INVITATION_PRESETS.some((preset) => preset.id === id) ? findPreset(id).name : 'Custom design';
}

export function starterDescription(id: string | null | undefined): string {
  const item = findCatalogTemplate(id);
  if (item) {
    const type = CATALOG_EVENT_TYPES.find((entry) => entry.id === item.eventType);
    return `Design ${String(item.designNo).padStart(2, '0')} of ${type?.designCount ?? 16} in the ${type?.name ?? 'event'} catalog.`;
  }

  return INVITATION_PRESETS.find((preset) => preset.id === id)?.description ?? 'A custom invitation design.';
}

export function isCatalogId(id: string | null | undefined): boolean {
  return Boolean(findCatalogTemplate(id));
}

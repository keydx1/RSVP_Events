import type { InvitationDesign, Template } from '@/types/models';
import { SAMPLE_EVENT, createDesignFromPreset } from './presets';

/**
 * Rebuilds a saved template's design, filling any field older saves omitted.
 *
 * Templates from before the design editor only have `blocks`; they fall back to
 * the default preset so the latest renderer still has a complete design. Shared
 * by the templates library and the event's "Theme & template" screen so both
 * read a template exactly the same way.
 */
export function designFromTemplate(template: Template): InvitationDesign {
  const base = createDesignFromPreset(template.design?.preset ?? 'garden', SAMPLE_EVENT);

  return {
    ...base,
    ...(template.design ?? {}),
    palette: { ...base.palette, ...(template.design?.palette ?? {}) },
    orientation: template.design?.orientation ?? template.orientation ?? 'portrait',
    photo: template.design?.photo ?? null,
  };
}

import { OrganizerTemplatesPage } from './TemplatesPage';

/**
 * The invitation builder on its own URL (/organizer/templates/new).
 *
 * Creating or editing a template is a page of its own rather than a dialog, so
 * the canvas, the copy fields and the save actions get the full width and the
 * browser's back button works as expected.
 */
export function NewTemplatePage() {
  return <OrganizerTemplatesPage mode="builder" />;
}

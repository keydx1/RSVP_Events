import { RsvpForm } from './RsvpForm';

/** The standalone /guest/:token/rsvp route; the same form lives in the link. */
export function RsvpFormPage() {
  return (
    <div className="mx-auto max-w-[var(--content-narrow)]">
      <RsvpForm />
    </div>
  );
}

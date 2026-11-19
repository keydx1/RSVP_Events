import { useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { cn } from '@/components/ui/cn';
import { FONT_PAIRINGS, getFontPairing } from './fonts';
import type { InvitationFont } from '@/types/models';

/**
 * The one font chooser used by the designer. The trigger shows the current
 * face, and the dialog lists the complete library with every name rendered in
 * its own typeface, so organizers can see all classes before choosing.
 */
export function TypefacePicker({
  value,
  onChange,
  id,
  'aria-invalid': invalid,
  'aria-describedby': describedBy,
}: {
  value: InvitationFont;
  onChange: (font: InvitationFont) => void;
  id?: string;
  'aria-invalid'?: boolean;
  'aria-describedby'?: string;
}) {
  const [open, setOpen] = useState(false);
  const current = getFontPairing(value);

  return (
    <>
      <button
        id={id}
        type="button"
        aria-haspopup="dialog"
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        title="Browse all typefaces"
        onClick={() => setOpen(true)}
        className="rsvp-input flex items-center justify-between gap-2 text-left"
      >
        <span className="flex min-w-0 items-baseline gap-2">
          <span
            aria-hidden="true"
            className="shrink-0 text-lg leading-none"
            style={{ fontFamily: current.display }}
          >
            Aa
          </span>
          <span className="truncate text-sm font-semibold">{current.name}</span>
        </span>
        <ChevronDown size={16} aria-hidden="true" className="shrink-0 text-muted" />
      </button>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Typeface library"
        description={`All ${FONT_PAIRINGS.length} font families — serif, sans serif, script, display and monospace. Every sample is rendered in its own face.`}
        size="lg"
      >
        <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {FONT_PAIRINGS.map((pairing) => {
            const active = pairing.id === current.id;
            return (
              <li key={pairing.id}>
                <button
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    onChange(pairing.id);
                    setOpen(false);
                  }}
                  className={cn(
                    'h-full w-full rounded-[var(--radius-sm)] border p-2.5 text-left transition',
                    active
                      ? 'border-primary-strong bg-primary-tint'
                      : 'border-line hover:border-muted hover:bg-surface',
                  )}
                >
                  <span className="flex items-start justify-between gap-2">
                    <span
                      className="text-base leading-snug font-semibold"
                      style={{ fontFamily: pairing.display }}
                    >
                      {pairing.name}
                    </span>
                    {active && (
                      <Check size={14} aria-hidden="true" className="shrink-0 text-primary-strong" />
                    )}
                  </span>
                  <span
                    className="mt-1 block text-xs leading-snug text-muted"
                    style={{ fontFamily: pairing.body }}
                  >
                    {pairing.description}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </Modal>
    </>
  );
}

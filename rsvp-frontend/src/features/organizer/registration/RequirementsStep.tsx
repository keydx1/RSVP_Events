import { ArrowLeft } from 'lucide-react';
import { Field } from '@/components/ui/Field';
import { Input } from '@/components/ui/Input';
import { Checkbox } from '@/components/ui/Checkbox';
import { Button } from '@/components/ui/Button';

export const EVENT_TYPE_OPTIONS = [
  { value: 'wedding', label: 'Wedding' },
  { value: 'birthday', label: 'Birthday' },
  { value: 'corporate', label: 'Corporate' },
  { value: 'debut', label: 'Debut' },
  { value: 'reunion', label: 'Reunion' },
  { value: 'other', label: 'Other' },
] as const;

export interface RequirementsValues {
  organization_name: string;
  event_types: string[];
  phone: string;
  valid_id_name: string;
  valid_id: File | null;
  terms: boolean;
}

export function RequirementsStep({
  values,
  errors,
  fullName,
  showPhone,
  onChange,
  onBack,
  onSubmit,
  submitting,
}: {
  values: RequirementsValues;
  fullName: string;
  errors: Record<string, string>;
  showPhone: boolean;
  onChange: (patch: Partial<RequirementsValues>) => void;
  onBack: () => void;
  onSubmit: () => void;
  submitting: boolean;
}) {
  function toggleEventType(type: string) {
    const next = values.event_types.includes(type)
      ? values.event_types.filter((value) => value !== type)
      : [...values.event_types, type];
    onChange({ event_types: next });
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
      noValidate
      className="space-y-4"
    >
      <div className="rounded-[var(--radius-sm)] border border-line bg-surface p-3">
        <p className="text-xs font-semibold tracking-wide text-muted uppercase">Organizer requirements</p>
        <ul className="mt-2 space-y-1 text-xs text-muted">
          <li>• Organization or business name</li>
          <li>• At least one event type you will host</li>
          <li>• The full name printed on the valid government ID</li>
          <li>• One valid government ID (JPG, PNG or WebP, up to 5 MB)</li>
          <li>• The ID image is checked to confirm it is a real government ID</li>
          <li>• Acceptance of the Terms of Service and Privacy Policy</li>
        </ul>
      </div>

      <Field label="Organization / business name" error={errors.organization_name} required>
        {(ids) => (
          <Input
            {...ids}
            autoComplete="organization"
            value={values.organization_name}
            onChange={(event) => onChange({ organization_name: event.target.value })}
          />
        )}
      </Field>

      {showPhone && (
        <Field
          label="GCash mobile number"
          error={errors.phone}
          hint="The number that will send the GCash payment."
          required
        >
          {(ids) => (
            <Input
              {...ids}
              type="tel"
              inputMode="numeric"
              autoComplete="tel"
              value={values.phone}
              onChange={(event) => onChange({ phone: event.target.value })}
            />
          )}
        </Field>
      )}

      <fieldset>
        <legend className="rsvp-label">
          Event types <span className="text-danger">*</span>
        </legend>
        <div className="mt-1.5 grid grid-cols-2 gap-2">
          {EVENT_TYPE_OPTIONS.map((option) => (
            <label key={option.value} className="flex items-center gap-2 text-sm">
              <Checkbox
                checked={values.event_types.includes(option.value)}
                onChange={() => toggleEventType(option.value)}
              />
              <span>{option.label}</span>
            </label>
          ))}
        </div>
        {errors.event_types && (
          <p role="alert" className="mt-1 text-sm font-medium text-danger">
            {errors.event_types}
          </p>
        )}
      </fieldset>

      <p className="rounded-[var(--radius-sm)] border border-line bg-bg p-2.5 text-xs text-muted">
        Account full name:{' '}
        <strong className="text-ink">{fullName.trim() || 'Not set'}</strong> — the ID name below
        must be the same name.
      </p>

      <Field
        label="Full name on your valid ID"
        error={errors.valid_id_name}
        hint="Type the exact name printed on the ID. Case, word order, punctuation and accents may differ."
        required
      >
        {(ids) => (
          <Input
            {...ids}
            autoComplete="name"
            value={values.valid_id_name}
            onChange={(event) => onChange({ valid_id_name: event.target.value })}
          />
        )}
      </Field>

      <Field
        label="Valid government ID"
        error={errors.valid_id}
        hint="Kept private. Never shown to guests. We read the image to check it is a valid government ID in your name."
        required
      >
        {(ids) => (
          <div>
            <input
              {...ids}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="rsvp-input"
              onChange={(event) => onChange({ valid_id: event.target.files?.[0] ?? null })}
            />
            {values.valid_id && (
              <p className="rsvp-hint mt-1 truncate">
                {values.valid_id.name} · {(values.valid_id.size / 1024 / 1024).toFixed(2)} MB
              </p>
            )}
          </div>
        )}
      </Field>

      <label className="flex items-start gap-2 text-sm">
        <Checkbox
          className="mt-0.5"
          checked={values.terms}
          onChange={(event) => onChange({ terms: event.target.checked })}
        />
        <span>
          I accept the Terms of Service and Privacy Policy, including the GCash-only payment rules.
        </span>
      </label>
      {errors.terms && (
        <p role="alert" className="text-sm font-medium text-danger">
          {errors.terms}
        </p>
      )}

      {!values.terms && (
        <p className="rsvp-hint">Accept the terms above to continue to payment.</p>
      )}

      <div className="flex gap-2">
        <Button
          type="button"
          variant="secondary"
          onClick={onBack}
          aria-label="Back"
          className="shrink-0 px-3"
          icon={<ArrowLeft size={16} aria-hidden="true" />}
        />
        <Button type="submit" fullWidth loading={submitting} disabled={!values.terms}>
          {submitting ? 'Checking your ID…' : 'Continue to payment'}
        </Button>
      </div>
    </form>
  );
}

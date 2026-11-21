import { Field } from '@/components/ui/Field';
import { Input } from '@/components/ui/Input';
import { PasswordField } from '@/components/ui/PasswordField';
import { Button } from '@/components/ui/Button';

export interface AccountValues {
  name: string;
  email: string;
  phone: string;
  password: string;
  password_confirmation: string;
}

export function AccountStep({
  values,
  errors,
  onChange,
  onNext,
}: {
  values: AccountValues;
  errors: Record<string, string>;
  onChange: (patch: Partial<AccountValues>) => void;
  onNext: () => void;
}) {
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onNext();
      }}
      noValidate
      className="space-y-4"
    >
      <Field label="Full name" error={errors.name} required>
        {(ids) => (
          <Input
            {...ids}
            autoComplete="name"
            value={values.name}
            onChange={(event) => onChange({ name: event.target.value })}
          />
        )}
      </Field>

      <Field
        label="Email"
        error={errors.email}
        hint="Only @gmail.com addresses are accepted."
        required
      >
        {(ids) => (
          <Input
            {...ids}
            type="email"
            autoComplete="username"
            placeholder="you@gmail.com"
            value={values.email}
            onChange={(event) => onChange({ email: event.target.value })}
          />
        )}
      </Field>

      <Field
        label="Mobile number"
        error={errors.phone}
        hint="GCash sender number, e.g. 09171234567."
        required
      >
        {(ids) => (
          <Input
            {...ids}
            type="tel"
            inputMode="numeric"
            autoComplete="tel"
            placeholder="09171234567"
            value={values.phone}
            onChange={(event) => onChange({ phone: event.target.value })}
          />
        )}
      </Field>

      <Field label="Password" error={errors.password} required>
        {(ids) => (
          <PasswordField
            {...ids}
            autoComplete="new-password"
            showStrength
            value={values.password}
            onChange={(event) => onChange({ password: event.target.value })}
          />
        )}
      </Field>

      <Field label="Confirm password" error={errors.password_confirmation} required>
        {(ids) => (
          <PasswordField
            {...ids}
            autoComplete="new-password"
            value={values.password_confirmation}
            onChange={(event) => onChange({ password_confirmation: event.target.value })}
          />
        )}
      </Field>

      <div className="rounded-[var(--radius-sm)] border border-line bg-surface p-3">
        <p className="text-xs font-semibold tracking-wide text-muted uppercase">Account requirements</p>
        <ul className="mt-2 space-y-1 text-xs text-muted">
          <li>• A valid @gmail.com email address</li>
          <li>• Your full name</li>
          <li>• An active mobile number (09XXXXXXXXX)</li>
          <li>• A strong password: 10+ characters, upper and lower case, a number and a symbol</li>
        </ul>
      </div>

      <Button type="submit" fullWidth>
        Continue to requirements
      </Button>
    </form>
  );
}

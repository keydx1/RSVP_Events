import { forwardRef, useState, type InputHTMLAttributes } from 'react';
import { Eye, EyeOff, Check, X } from 'lucide-react';
import { cn } from './cn';
import { passwordChecks } from '@/lib/validators';

interface PasswordFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  /** Show the live checklist while typing (sign-up / reset only). */
  showStrength?: boolean;
}

export const PasswordField = forwardRef<HTMLInputElement, PasswordFieldProps>(function PasswordField(
  { className, showStrength = false, value, ...rest },
  ref,
) {
  const [visible, setVisible] = useState(false);
  const checks = showStrength ? passwordChecks(String(value ?? '')) : [];
  const allMet = checks.length > 0 && checks.every((check) => check.met);
  const hasInput = String(value ?? '').length > 0;

  return (
    <div className="w-full">
      <div className="relative">
        <input
          ref={ref}
          type={visible ? 'text' : 'password'}
          value={value}
          className={cn('rsvp-input pr-11', className)}
          {...rest}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? 'Hide password' : 'Show password'}
          aria-pressed={visible}
          className="rsvp-field-action"
        >
          {visible ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
        </button>
      </div>

      {showStrength && (
        <div className="mt-2" aria-live="polite">
          <p
            className={cn(
              'text-xs font-semibold',
              allMet ? 'text-primary-strong' : hasInput ? 'text-danger' : 'text-muted',
            )}
          >
            {allMet ? 'Strong password' : hasInput ? 'Password not strong enough yet' : 'Password must be strong'}
          </p>
          <ul className="mt-1.5 grid grid-cols-1 gap-0.5 sm:grid-cols-2">
            {checks.map((check) => (
              <li
                key={check.id}
                className={cn(
                  'flex items-center gap-1.5 text-xs',
                  check.met ? 'text-primary-strong' : 'text-muted',
                )}
              >
                {/* Icon + text, never colour alone. */}
                {check.met ? (
                  <Check size={13} aria-hidden="true" />
                ) : (
                  <X size={13} aria-hidden="true" />
                )}
                <span>
                  {check.label}
                  <span className="sr-only">: {check.met ? 'met' : 'not met'}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
});

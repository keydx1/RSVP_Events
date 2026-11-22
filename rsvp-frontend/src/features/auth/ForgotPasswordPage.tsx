import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, MailCheck, ShieldCheck } from 'lucide-react';
import { AuthShell } from './AuthShell';
import { Button, LinkButton } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { Input } from '@/components/ui/Input';
import { PasswordField } from '@/components/ui/PasswordField';
import { forgotPassword, resetPassword, verifyResetCode } from '@/api/auth';
import { toApiError } from '@/api/client';
import { emailSchema, passwordSchema } from '@/lib/validators';

type Step = 'email' | 'code' | 'password' | 'done';

const STEPS = ['Email', 'Code', 'New password'] as const;

export function ForgotPasswordPage() {
  const [step, setStep] = useState<Step>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirmation, setPasswordConfirmation] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function validateEmail(): string | null {
    const parsed = emailSchema.safeParse(email);
    if (!parsed.success) {
      setErrors({ email: parsed.error.issues[0]?.message ?? 'Enter a valid Gmail address.' });
      return null;
    }
    return parsed.data.toLowerCase();
  }

  function validateCode(): string | null {
    const entered = code.trim();
    if (!/^\d{6}$/.test(entered)) {
      setErrors({ code: 'Enter the 6-digit code from your email.' });
      return null;
    }
    return entered;
  }

  function validatePassword(): string | null {
    const next: Record<string, string> = {};
    const parsed = passwordSchema.safeParse(password);
    if (!parsed.success) {
      next.password = parsed.error.issues[0]?.message ?? 'Choose a stronger password.';
    }
    if (password !== passwordConfirmation) {
      next.password_confirmation = 'Passwords do not match.';
    }
    setErrors(next);
    return Object.keys(next).length ? null : password;
  }

  async function submitEmail(event: FormEvent) {
    event.preventDefault();
    setFormError(null);
    setNotice(null);

    const address = validateEmail();
    if (!address) return;

    setErrors({});
    setBusy(true);
    try {
      await forgotPassword(address);
      setEmail(address);
      setCode('');
      setStep('code');
    } catch (error) {
      const apiError = toApiError(error);
      if (apiError.errors.email?.[0]) {
        setErrors({ email: apiError.errors.email[0] });
      } else {
        setFormError(apiError.message);
      }
    } finally {
      setBusy(false);
    }
  }

  async function submitCode(event: FormEvent) {
    event.preventDefault();
    setFormError(null);
    setNotice(null);

    const entered = validateCode();
    if (!entered) return;

    setErrors({});
    setBusy(true);
    try {
      await verifyResetCode(email, entered);
      setCode(entered);
      setStep('password');
    } catch (error) {
      const apiError = toApiError(error);
      if (apiError.errors.code?.[0]) {
        setErrors({ code: apiError.errors.code[0] });
      } else {
        setFormError(apiError.message);
      }
    } finally {
      setBusy(false);
    }
  }

  async function resend() {
    setFormError(null);
    setNotice(null);
    setBusy(true);
    try {
      await forgotPassword(email);
      setNotice('If the address exists, a new code is on its way.');
    } catch (error) {
      setFormError(toApiError(error).message);
    } finally {
      setBusy(false);
    }
  }

  async function submitPassword(event: FormEvent) {
    event.preventDefault();
    setFormError(null);

    const chosen = validatePassword();
    if (!chosen) return;

    setErrors({});
    setBusy(true);
    try {
      await resetPassword({
        email,
        code,
        password: chosen,
        password_confirmation: passwordConfirmation,
      });
      setStep('done');
    } catch (error) {
      const apiError = toApiError(error);
      if (apiError.errors.code?.[0]) {
        setFormError(apiError.errors.code[0]);
      } else if (apiError.errors.password?.[0]) {
        setErrors({ password: apiError.errors.password[0] });
      } else {
        setFormError(apiError.message);
      }
    } finally {
      setBusy(false);
    }
  }

  const title =
    step === 'email'
      ? 'Reset your password'
      : step === 'code'
        ? 'Check your email'
        : step === 'password'
          ? 'Choose a new password'
          : 'Password updated';

  const subtitle =
    step === 'email'
      ? 'Enter your Gmail address and we will send a 6-digit code.'
      : step === 'code'
        ? `We sent a 6-digit code to ${email}. It expires in 10 minutes.`
        : step === 'password'
          ? 'Use at least 10 characters with upper case, lower case, a number and a symbol.'
          : 'You can now sign in with your new password.';

  const activeIndex = step === 'email' ? 0 : step === 'code' ? 1 : 2;

  return (
    <AuthShell
      title={title}
      subtitle={subtitle}
      footer={
        <Link to="/login" className="rsvp-link font-semibold">
          Back to sign in
        </Link>
      }
    >
      {step !== 'done' && (
        <div className="mb-5 flex items-center gap-1" aria-label="Password reset steps">
          {STEPS.map((label, index) => (
            <div key={label} className="flex flex-1 items-center gap-1.5">
              <span
                className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs font-bold ${
                  index <= activeIndex
                    ? 'bg-primary text-[color:var(--on-accent)]'
                    : 'border border-line bg-surface text-muted'
                }`}
                aria-current={index === activeIndex ? 'step' : undefined}
              >
                {index + 1}
              </span>
              <span className={`text-xs font-semibold ${index === activeIndex ? 'text-ink' : 'text-muted'}`}>
                {label}
              </span>
            </div>
          ))}
        </div>
      )}

      {formError && (
        <div
          role="alert"
          className="mb-4 flex items-start gap-2 rounded-[var(--radius-sm)] bg-danger-bg p-3 text-sm text-danger"
        >
          <AlertTriangle size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
          <span>{formError}</span>
        </div>
      )}

      {notice && (
        <div
          role="status"
          className="mb-4 flex items-start gap-2 rounded-[var(--radius-sm)] bg-primary-tint p-3 text-sm text-primary-strong"
        >
          <MailCheck size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {step === 'email' && (
        <form onSubmit={submitEmail} noValidate className="space-y-4">
          <Field label="Email" error={errors.email} hint="Only @gmail.com addresses are accepted." required>
            {(ids) => (
              <Input
                {...ids}
                type="email"
                autoComplete="email"
                placeholder="you@gmail.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            )}
          </Field>

          <Button type="submit" fullWidth loading={busy}>
            Send code
          </Button>
        </form>
      )}

      {step === 'code' && (
        <form onSubmit={submitCode} noValidate className="space-y-4">
          <Field
            label="6-digit code"
            error={errors.code}
            hint="Check your inbox and spam folder. The code expires in 10 minutes."
            required
          >
            {(ids) => (
              <Input
                {...ids}
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]*"
                maxLength={6}
                placeholder="123456"
                className="text-center text-xl font-bold tracking-[0.4em]"
                value={code}
                onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
              />
            )}
          </Field>

          <Button type="submit" fullWidth loading={busy}>
            Verify code
          </Button>

          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <button type="button" onClick={() => void resend()} className="rsvp-link font-semibold" disabled={busy}>
              Resend code
            </button>
            <button
              type="button"
              onClick={() => {
                setStep('email');
                setCode('');
                setErrors({});
                setNotice(null);
              }}
              className="rsvp-link font-semibold"
            >
              Use a different email
            </button>
          </div>
        </form>
      )}

      {step === 'password' && (
        <form onSubmit={submitPassword} noValidate className="space-y-4">
          <div className="flex items-start gap-2 rounded-[var(--radius-sm)] bg-primary-tint p-3 text-sm text-primary-strong">
            <ShieldCheck size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
            <span>Code verified for {email}. Choose your new password.</span>
          </div>

          <Field label="New password" error={errors.password} required>
            {(ids) => (
              <PasswordField
                {...ids}
                autoComplete="new-password"
                showStrength
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
            )}
          </Field>

          <Field label="Confirm new password" error={errors.password_confirmation} required>
            {(ids) => (
              <PasswordField
                {...ids}
                autoComplete="new-password"
                value={passwordConfirmation}
                onChange={(event) => setPasswordConfirmation(event.target.value)}
              />
            )}
          </Field>

          <Button type="submit" fullWidth loading={busy}>
            Update password
          </Button>
        </form>
      )}

      {step === 'done' && (
        <div className="space-y-4">
          <div className="flex items-start gap-2 rounded-[var(--radius-sm)] bg-primary-tint p-3 text-sm text-primary-strong">
            <MailCheck size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
            <span>Your password was updated. Sign in with the new password.</span>
          </div>

          <LinkButton to="/login" fullWidth>
            Sign in
          </LinkButton>
        </div>
      )}
    </AuthShell>
  );
}

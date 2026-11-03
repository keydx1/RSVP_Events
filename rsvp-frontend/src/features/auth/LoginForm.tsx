import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertTriangle, ArrowRight, Lock, Mail } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { Input } from '@/components/ui/Input';
import { PasswordField } from '@/components/ui/PasswordField';
import { Checkbox } from '@/components/ui/Checkbox';
import { useAuthStore } from '@/stores/authStore';
import { toApiError } from '@/api/client';
import { GMAIL_RE, loginSchema, type LoginValues } from '@/lib/validators';
import { roleHome } from '@/lib/roleHome';

/**
 * §4.4 — exactly one form: email + password.
 *
 * There is deliberately NO admin/organizer/guest button, tab or segmented
 * control. The role is a property of the account and is resolved server-side;
 * offering a choice would open a privilege-escalation path.
 *
 * Extracted from `/login` so the fields, the Gmail rule and the 429 countdown
 * live in exactly one place.
 */
export function LoginForm() {
  const signIn = useAuthStore((s) => s.signIn);
  const navigate = useNavigate();
  const location = useLocation();
  const [formError, setFormError] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);

  const {
    register,
    handleSubmit,
    setError,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '', remember: false },
    mode: 'onBlur',
  });

  const emailValue = watch('email') ?? '';
  const gmailHint =
    emailValue.length > 3 && !GMAIL_RE.test(emailValue.trim().toLowerCase())
      ? 'Please use a @gmail.com address.'
      : null;

  // 429 → a live countdown instead of a dead form.
  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => setCooldown((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  async function onSubmit(values: LoginValues) {
    setFormError(null);
    try {
      const role = await signIn({
        email: values.email.trim().toLowerCase(),
        password: values.password,
        remember: values.remember,
      });

      const from = (location.state as { from?: string } | null)?.from;
      // The role decides the destination — the server told us what it is.
      navigate(from ?? roleHome(role), { replace: true });
    } catch (error) {
      const apiError = toApiError(error);

      if (apiError.status === 429) {
        const retryAfter = 60;
        setCooldown(retryAfter);
        setFormError(apiError.message);
        return;
      }

      // Map 422 field errors onto the form (anti-enumeration message included).
      let mapped = false;
      for (const [field, messages] of Object.entries(apiError.errors)) {
        if (field === 'email' || field === 'password') {
          setError(field, { type: 'server', message: messages[0] });
          mapped = true;
        }
      }

      setFormError(mapped ? null : apiError.message);
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
      {formError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-[var(--radius-sm)] bg-danger-bg p-3 text-sm text-danger"
        >
          <AlertTriangle size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
          <span className="leading-snug">
            {formError}
            {cooldown > 0 && <strong className="ml-1">Try again in {cooldown}s.</strong>}
          </span>
        </div>
      )}

      <Field label="Email" error={errors.email?.message} hint={gmailHint} required>
        {(ids) => (
          <div className="relative">
            <Mail
              size={16}
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted"
            />
            <Input
              {...ids}
              type="email"
              autoComplete="username"
              autoFocus
              placeholder="you@gmail.com"
              className="pl-9"
              {...register('email')}
            />
          </div>
        )}
      </Field>

      <Field label="Password" error={errors.password?.message} required>
        {(ids) => (
          <div className="relative">
            <Lock
              size={16}
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3 z-10 -translate-y-1/2 text-muted"
            />
            <PasswordField
              {...ids}
              autoComplete="current-password"
              className="pl-9"
              {...register('password')}
            />
          </div>
        )}
      </Field>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
        <label className="flex cursor-pointer items-center gap-2 text-sm select-none">
          <Checkbox {...register('remember')} />
          <span>Remember me</span>
        </label>
        <Link to="/forgot-password" className="rsvp-link text-sm">
          Forgot password?
        </Link>
      </div>

      <Button
        type="submit"
        size="lg"
        fullWidth
        loading={isSubmitting}
        disabled={cooldown > 0}
        className="mt-1"
      >
        {cooldown > 0 ? (
          `Please wait ${cooldown}s`
        ) : (
          <>
            Sign in
            <ArrowRight size={17} aria-hidden="true" />
          </>
        )}
      </Button>
    </form>
  );
}

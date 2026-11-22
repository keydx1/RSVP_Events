import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertTriangle, MailCheck } from 'lucide-react';
import { AuthShell } from './AuthShell';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { Input } from '@/components/ui/Input';
import { forgotPassword } from '@/api/auth';
import { toApiError } from '@/api/client';
import { forgotPasswordSchema, type ForgotPasswordValues } from '@/lib/validators';

export function ForgotPasswordPage() {
  const [sent, setSent] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordValues>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: '' },
  });

  async function onSubmit(values: ForgotPasswordValues) {
    setFormError(null);
    try {
      const message = await forgotPassword(values.email.trim().toLowerCase());
      setSent(message ?? 'If that address exists, a reset link is on its way.');
    } catch (error) {
      const apiError = toApiError(error);
      const emailError = apiError.errors.email?.[0];
      if (emailError) {
        setError('email', { type: 'server', message: emailError });
      } else {
        setFormError(apiError.message);
      }
    }
  }

  return (
    <AuthShell
      title="Reset your password"
      subtitle="We will email a reset link to your Gmail address."
      footer={
        <Link to="/login" className="rsvp-link font-semibold">
          Back to sign in
        </Link>
      }
    >
      {sent ? (
        <div className="flex items-start gap-2 rounded-[var(--radius-sm)] bg-primary-tint p-3 text-sm">
          <MailCheck size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-primary-strong" />
          <span>{sent}</span>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
          {formError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-[var(--radius-sm)] bg-danger-bg p-3 text-sm text-danger"
            >
              <AlertTriangle size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          <Field label="Email" error={errors.email?.message} required>
            {(ids) => (
              <Input {...ids} type="email" autoComplete="username" placeholder="you@gmail.com" {...register('email')} />
            )}
          </Field>

          <Button type="submit" fullWidth loading={isSubmitting}>
            Send reset link
          </Button>
        </form>
      )}
    </AuthShell>
  );
}

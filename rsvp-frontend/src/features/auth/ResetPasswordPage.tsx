import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertTriangle } from 'lucide-react';
import { AuthShell } from './AuthShell';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { Input } from '@/components/ui/Input';
import { PasswordField } from '@/components/ui/PasswordField';
import { resetPassword } from '@/api/auth';
import { toApiError } from '@/api/client';
import { resetPasswordSchema, type ResetPasswordValues } from '@/lib/validators';
import { toast } from '@/stores/toastStore';

export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const token = params.get('token') ?? '';
  const emailFromLink = params.get('email') ?? '';
  const [formError, setFormError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { email: emailFromLink, password: '', password_confirmation: '' },
  });

  async function onSubmit(values: ResetPasswordValues) {
    setFormError(null);
    try {
      await resetPassword({
        token,
        email: values.email.trim().toLowerCase(),
        password: values.password,
        password_confirmation: values.password_confirmation,
      });
      toast.success('Password updated. Please sign in.');
      navigate('/login', { replace: true });
    } catch (error) {
      const apiError = toApiError(error);
      if (apiError.errors.email?.[0]) {
        setError('email', { type: 'server', message: apiError.errors.email[0] });
      } else if (apiError.errors.password?.[0]) {
        setError('password', { type: 'server', message: apiError.errors.password[0] });
      } else {
        setFormError(apiError.message);
      }
    }
  }

  return (
    <AuthShell
      title="Choose a new password"
      subtitle="It must be at least 10 characters with upper case, lower case, a number and a symbol."
      footer={
        <Link to="/login" className="rsvp-link font-semibold">
          Back to sign in
        </Link>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        {!token && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-[var(--radius-sm)] bg-danger-bg p-3 text-sm text-danger"
          >
            <AlertTriangle size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
            <span>This reset link is missing its token. Request a new one.</span>
          </div>
        )}

        {formError && (
          <div role="alert" className="rounded-[var(--radius-sm)] bg-danger-bg p-3 text-sm text-danger">
            {formError}
          </div>
        )}

        <Field label="Email" error={errors.email?.message} required>
          {(ids) => <Input {...ids} type="email" autoComplete="username" {...register('email')} />}
        </Field>

        <Field label="New password" error={errors.password?.message} required>
          {(ids) => (
            <PasswordField {...ids} autoComplete="new-password" showStrength {...register('password')} />
          )}
        </Field>

        <Field label="Confirm new password" error={errors.password_confirmation?.message} required>
          {(ids) => (
            <PasswordField {...ids} autoComplete="new-password" {...register('password_confirmation')} />
          )}
        </Field>

        <Button type="submit" fullWidth loading={isSubmitting} disabled={!token}>
          Update password
        </Button>
      </form>
    </AuthShell>
  );
}

import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertTriangle } from 'lucide-react';
import { AuthShell } from './AuthShell';
import { BackLink } from '@/components/ui/BackLink';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { Input } from '@/components/ui/Input';
import { PasswordField } from '@/components/ui/PasswordField';
import { useAuthStore } from '@/stores/authStore';
import { toApiError } from '@/api/client';
import { signUpSchema, type SignUpValues } from '@/lib/validators';
import { roleHome } from '@/lib/roleHome';

export function SignUpPage() {
  const signUp = useAuthStore((s) => s.signUp);
  const navigate = useNavigate();
  const [formError, setFormError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setError,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<SignUpValues>({
    resolver: zodResolver(signUpSchema),
    defaultValues: { name: '', email: '', password: '', password_confirmation: '' },
    mode: 'onTouched',
  });

  const passwordValue = watch('password') ?? '';

  async function onSubmit(values: SignUpValues) {
    setFormError(null);
    try {
      const role = await signUp({
        name: values.name.trim(),
        email: values.email.trim().toLowerCase(),
        password: values.password,
        password_confirmation: values.password_confirmation,
      });
      navigate(roleHome(role), { replace: true });
    } catch (error) {
      const apiError = toApiError(error);
      let mapped = false;

      for (const [field, messages] of Object.entries(apiError.errors)) {
        if (field === 'name' || field === 'email' || field === 'password') {
          setError(field, { type: 'server', message: messages[0] });
          mapped = true;
        }
      }

      setFormError(mapped ? null : apiError.message);
    }
  }

  return (
    <AuthShell
      title="Create your account"
      subtitle="Use your Gmail address and choose a strong password."
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" className="rsvp-link font-semibold">
            Sign in
          </Link>
        </>
      }
    >
      <div className="mb-4 flex justify-end">
        <BackLink to="/login">Back to sign in</BackLink>
      </div>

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

        <Field label="Full name" error={errors.name?.message} required>
          {(ids) => <Input {...ids} autoComplete="name" {...register('name')} />}
        </Field>

        <Field
          label="Email"
          error={errors.email?.message}
          hint="Only @gmail.com addresses are accepted."
          required
        >
          {(ids) => (
            <Input {...ids} type="email" autoComplete="username" placeholder="you@gmail.com" {...register('email')} />
          )}
        </Field>

        <Field label="Password" error={errors.password?.message} required>
          {(ids) => (
            <PasswordField
              {...ids}
              autoComplete="new-password"
              showStrength
              {...register('password')}
            />
          )}
        </Field>

        <Field label="Confirm password" error={errors.password_confirmation?.message} required>
          {(ids) => (
            <PasswordField
              {...ids}
              autoComplete="new-password"
              data-match={passwordValue.length > 0}
              {...register('password_confirmation')}
            />
          )}
        </Field>

        <Button type="submit" fullWidth loading={isSubmitting}>
          Create account
        </Button>
      </form>
    </AuthShell>
  );
}

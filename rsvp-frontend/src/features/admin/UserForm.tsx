import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { Input } from '@/components/ui/Input';
import { PasswordField } from '@/components/ui/PasswordField';
import { Select } from '@/components/ui/Select';
import { createUser, listRoles, updateUser } from '@/api/admin';
import { toApiError } from '@/api/client';
import { emailSchema, passwordSchema } from '@/lib/validators';
import { QUERY_KEYS } from '@/lib/constants';
import { toast } from '@/stores/toastStore';
import { ROLE_LABELS, ROLE_NAMES, USER_STATUSES, type RoleName } from '@/types/enums';
import type { User } from '@/types/models';

/*
 * Editing leaves the password optional; creating requires it. Either way the
 * gmail + strong-password rules apply whenever a value is present (§8.2/§8.3).
 */
const formSchema = z
  .object({
    name: z.string().trim().min(2, 'Please enter a full name.'),
    email: emailSchema,
    role: z.enum(['admin', 'organizer', 'guest']),
    phone: z.string().trim().max(40).optional().or(z.literal('')),
    status: z.enum(['active', 'suspended']),
    password: z.string().optional().or(z.literal('')),
    password_confirmation: z.string().optional().or(z.literal('')),
  })
  .refine((values) => !values.password || passwordSchema.safeParse(values.password).success, {
    message: 'Must be at least 10 characters with upper case, lower case, a number and a symbol.',
    path: ['password'],
  })
  .refine((values) => values.password === values.password_confirmation, {
    message: 'Passwords do not match.',
    path: ['password_confirmation'],
  });

type FormValues = z.infer<typeof formSchema>;

/**
 * One form for both entry points: the full page at /admin/users/new and
 * /admin/users/:id/edit, and the "Add user" modal on the users list. `user`
 * is null when creating.
 */
export function AdminUserForm({
  user,
  onSaved,
  onCancel,
}: {
  user?: User | null;
  onSaved: (user: User) => void;
  onCancel: () => void;
}) {
  const isEdit = Boolean(user);
  const [formError, setFormError] = useState<string | null>(null);

  // Roles come from the backend catalog so they can never drift from the API.
  const rolesQuery = useQuery({
    queryKey: QUERY_KEYS.adminRoles,
    queryFn: listRoles,
  });

  const roleNames: RoleName[] = rolesQuery.data?.map((role) => role.name) ?? [...ROLE_NAMES];

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: '',
      email: '',
      role: 'organizer',
      phone: '',
      status: 'active',
      password: '',
      password_confirmation: '',
    },
  });

  useEffect(() => {
    if (!user) return;
    reset({
      name: user.name,
      email: user.email,
      role: user.role?.name ?? 'guest',
      phone: user.phone ?? '',
      status: user.status,
      password: '',
      password_confirmation: '',
    });
  }, [user, reset]);

  const passwordValue = watch('password') ?? '';

  async function onSubmit(values: FormValues) {
    setFormError(null);

    const payload = {
      name: values.name.trim(),
      email: values.email.trim().toLowerCase(),
      role: values.role as RoleName,
      phone: values.phone?.trim() || null,
      status: values.status,
      ...(values.password
        ? { password: values.password, password_confirmation: values.password_confirmation }
        : {}),
    };

    try {
      const saved = isEdit && user ? await updateUser(user.id, payload) : await createUser(payload);
      toast.success(isEdit ? 'User updated.' : 'User created.');
      onSaved(saved);
    } catch (error) {
      const apiError = toApiError(error);
      let mapped = false;
      for (const [field, messages] of Object.entries(apiError.errors)) {
        if (field in values) {
          setError(field as keyof FormValues, { type: 'server', message: messages[0] });
          mapped = true;
        }
      }
      setFormError(mapped ? null : apiError.message);
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
      {formError && (
        <div role="alert" className="rounded-[var(--radius-sm)] bg-danger-bg p-3 text-sm text-danger">
          {formError}
        </div>
      )}

      <Field label="Full name" error={errors.name?.message} required>
        {(ids) => <Input {...ids} autoComplete="off" {...register('name')} />}
      </Field>

      <Field label="Email" error={errors.email?.message} hint="Must end with @gmail.com." required>
        {(ids) => <Input {...ids} type="email" autoComplete="off" {...register('email')} />}
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Role" error={errors.role?.message} required>
          {(ids) => (
            <Select {...ids} {...register('role')}>
              {roleNames.map((name) => (
                <option key={name} value={name}>
                  {ROLE_LABELS[name]}
                </option>
              ))}
            </Select>
          )}
        </Field>

        <Field label="Status" error={errors.status?.message}>
          {(ids) => (
            <Select {...ids} {...register('status')}>
              {USER_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {status === 'active' ? 'Active' : 'Suspended'}
                </option>
              ))}
            </Select>
          )}
        </Field>
      </div>

      <Field label="Phone" error={errors.phone?.message}>
        {(ids) => <Input {...ids} type="tel" autoComplete="off" {...register('phone')} />}
      </Field>

      <Field
        label={isEdit ? 'New password (optional)' : 'Password'}
        error={errors.password?.message}
        required={!isEdit}
      >
        {(ids) => (
          <PasswordField
            {...ids}
            autoComplete="new-password"
            showStrength={!isEdit || passwordValue.length > 0}
            {...register('password')}
          />
        )}
      </Field>

      {/* The confirm box only appears once a new password is being typed, so
          the form starts with a single password field. */}
      {passwordValue.length > 0 && (
        <Field label="Confirm password" error={errors.password_confirmation?.message} required>
          {(ids) => (
            <PasswordField {...ids} autoComplete="new-password" {...register('password_confirmation')} />
          )}
        </Field>
      )}

      <div className="flex flex-wrap gap-2">
        <Button type="submit" loading={isSubmitting}>
          {isEdit ? 'Save changes' : 'Create user'}
        </Button>
        <Button variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

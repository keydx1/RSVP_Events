import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { Button, LinkButton } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { Input } from '@/components/ui/Input';
import { PasswordField } from '@/components/ui/PasswordField';
import { Select } from '@/components/ui/Select';
import { ErrorState, Skeleton } from '@/components/ui/States';
import { createUser, listRoles, updateUser } from '@/api/admin';
import { api, toApiError } from '@/api/client';
import type { ApiEnvelope } from '@/types/api';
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

export function AdminUserFormPage() {
  const { id } = useParams<{ id?: string }>();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const [formError, setFormError] = useState<string | null>(null);

  const detailQuery = useQuery({
    queryKey: ['admin', 'user', id],
    queryFn: async () => {
      const { data } = await api.get<ApiEnvelope<User>>(`/api/admin/users/${id}`);
      return data.data;
    },
    enabled: isEdit,
  });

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
    if (!detailQuery.data) return;
    reset({
      name: detailQuery.data.name,
      email: detailQuery.data.email,
      role: detailQuery.data.role?.name ?? 'guest',
      phone: detailQuery.data.phone ?? '',
      status: detailQuery.data.status,
      password: '',
      password_confirmation: '',
    });
  }, [detailQuery.data, reset]);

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
      if (isEdit && id) {
        await updateUser(Number(id), payload);
        toast.success('User updated.');
      } else {
        await createUser(payload);
        toast.success('User created.');
      }
      navigate('/admin/users');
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

  if (isEdit && detailQuery.isLoading) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-72" />
      </div>
    );
  }

  if (isEdit && detailQuery.isError) {
    return <ErrorState title="User not found" onRetry={() => void detailQuery.refetch()} />;
  }

  return (
    <>
      <PageHeader
        title={isEdit ? 'Edit user' : 'Add user'}
        description={
          isEdit
            ? 'Leave the password blank to keep the current one.'
            : 'The account is created active and can sign in immediately.'
        }
        actions={
          <LinkButton
            to="/admin/users"
            variant="secondary"
            size="sm"
            icon={<ArrowLeft size={15} aria-hidden="true" />}
            className="shadow-[var(--shadow-sm)] hover:bg-primary-tint hover:border-primary-strong/40 hover:text-primary-strong"
          >
            Back to users
          </LinkButton>
        }
      />

      <Card className="max-w-2xl">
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
            <Button variant="secondary" onClick={() => navigate('/admin/users')}>
              Cancel
            </Button>
          </div>
        </form>
      </Card>
    </>
  );
}

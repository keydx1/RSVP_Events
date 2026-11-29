import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useQuery } from '@tanstack/react-query';
import { BackLink } from '@/components/ui/BackLink';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { Select } from '@/components/ui/Select';
import { ErrorState, Skeleton } from '@/components/ui/States';
import { createEvent, getEvent, listOrganizerThemes, listOrganizerTemplates, updateEvent } from '@/api/organizer';
import { toApiError } from '@/api/client';
import { toDateTimeLocal } from '@/lib/formatters';
import { useNow } from '@/hooks/useNow';
import { QUERY_KEYS } from '@/lib/constants';
import { toast } from '@/stores/toastStore';

const schema = z
  .object({
    title: z.string().trim().min(3, 'Give the event a title of at least 3 characters.'),
    description: z.string().trim().max(5000).optional().or(z.literal('')),
    theme_id: z.string().optional(),
    template_id: z.string().optional(),
    venue_name: z.string().trim().max(180).optional().or(z.literal('')),
    venue_address: z.string().trim().max(255).optional().or(z.literal('')),
    starts_at: z.string().min(1, 'A start date and time is required.'),
    ends_at: z.string().optional().or(z.literal('')),
    rsvp_deadline: z.string().optional().or(z.literal('')),
    capacity: z.string().optional(),
    visibility: z.enum(['public', 'private']),
  })
  .refine((v) => !v.ends_at || new Date(v.ends_at) > new Date(v.starts_at), {
    message: 'The end must be after the start.',
    path: ['ends_at'],
  })
  .refine((v) => !v.rsvp_deadline || new Date(v.rsvp_deadline) <= new Date(v.starts_at), {
    message: 'The RSVP deadline must be on or before the start.',
    path: ['rsvp_deadline'],
  });

type FormValues = z.infer<typeof schema>;

export function EventFormPage() {
  const { id } = useParams<{ id?: string }>();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const [formError, setFormError] = useState<string | null>(null);
  // A clock rather than a snapshot: as the form sits open, times that have
  // already passed drop out of the pickers instead of staying selectable.
  const now = useNow(30_000);

  const eventQuery = useQuery({
    queryKey: QUERY_KEYS.organizerEvent(id ?? ''),
    queryFn: () => getEvent(id as string),
    enabled: isEdit,
  });

  const themesQuery = useQuery({ queryKey: QUERY_KEYS.organizerThemes, queryFn: listOrganizerThemes });
  const templatesQuery = useQuery({ queryKey: QUERY_KEYS.organizerTemplates, queryFn: listOrganizerTemplates });

  const {
    register,
    handleSubmit,
    reset,
    setError,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      title: '',
      description: '',
      theme_id: '',
      template_id: '',
      venue_name: '',
      venue_address: '',
      starts_at: '',
      ends_at: '',
      rsvp_deadline: '',
      capacity: '',
      visibility: 'private',
    },
  });

  useEffect(() => {
    const event = eventQuery.data;
    if (!event) return;

    reset({
      title: event.title,
      description: event.description ?? '',
      theme_id: event.theme_id ? String(event.theme_id) : '',
      template_id: event.template_id ? String(event.template_id) : '',
      venue_name: event.venue_name ?? '',
      venue_address: event.venue_address ?? '',
      starts_at: toDateTimeLocal(event.starts_at),
      ends_at: toDateTimeLocal(event.ends_at),
      rsvp_deadline: toDateTimeLocal(event.rsvp_deadline),
      capacity: event.capacity ? String(event.capacity) : '',
      visibility: event.visibility,
    });
  }, [eventQuery.data, reset]);

  /**
   * Earliest selectable value for a picker: the current time, except when an
   * existing event already sits in the past — editing it must not be blocked
   * by the very value it was saved with.
   */
  const floorFor = (value: string | null | undefined) => {
    const time = value ? new Date(value).getTime() : Number.NaN;
    return toDateTimeLocal(
      new Date(Number.isNaN(time) ? now : Math.min(now, time)).toISOString(),
    );
  };

  const startMin = floorFor(eventQuery.data?.starts_at);
  const deadlineMin = floorFor(eventQuery.data?.rsvp_deadline);
  const startsAtValue = watch('starts_at');

  async function onSubmit(values: FormValues) {
    setFormError(null);

    const payload = {
      title: values.title.trim(),
      description: values.description?.trim() || null,
      theme_id: values.theme_id ? Number(values.theme_id) : null,
      template_id: values.template_id ? Number(values.template_id) : null,
      venue_name: values.venue_name?.trim() || null,
      venue_address: values.venue_address?.trim() || null,
      starts_at: new Date(values.starts_at).toISOString(),
      ends_at: values.ends_at ? new Date(values.ends_at).toISOString() : null,
      rsvp_deadline: values.rsvp_deadline ? new Date(values.rsvp_deadline).toISOString() : null,
      capacity: values.capacity ? Number(values.capacity) : null,
      visibility: values.visibility,
    };

    try {
      if (isEdit && id) {
        await updateEvent(id, payload);
        toast.success('Event updated.');
        navigate(`/organizer/events/${id}`);
      } else {
        const created = await createEvent(payload);
        toast.success('Event created. Add guests next.');
        navigate(`/organizer/events/${created.id}`);
      }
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

  if (isEdit && eventQuery.isLoading) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-96" />
      </div>
    );
  }

  if (isEdit && eventQuery.isError) {
    return <ErrorState title="Event not found" onRetry={() => void eventQuery.refetch()} />;
  }

  return (
    <>
      <PageHeader
        title={isEdit ? 'Edit event' : 'Create event'}
        description={
          isEdit
            ? 'Changes are visible to guests as soon as you save.'
            : 'The event starts as a draft until you publish it.'
        }
        actions={
          <BackLink to="/organizer/events" label="Back to my events" />
        }
      />

      <Card className="max-w-3xl">
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
          {formError && (
            <div role="alert" className="rounded-[var(--radius-sm)] bg-danger-bg p-3 text-sm text-danger">
              {formError}
            </div>
          )}

          <Field label="Event title" error={errors.title?.message} required>
            {(ids) => <Input {...ids} placeholder="Annual Gala 2026" {...register('title')} />}
          </Field>

          <Field label="Description" error={errors.description?.message}>
            {(ids) => <Textarea {...ids} rows={4} {...register('description')} />}
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Visibility" error={errors.visibility?.message}>
              {(ids) => (
                <Select {...ids} {...register('visibility')}>
                  <option value="private">Private (invitation link only)</option>
                  <option value="public">Public (listed on the event page)</option>
                </Select>
              )}
            </Field>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Venue name" error={errors.venue_name?.message}>
              {(ids) => <Input {...ids} {...register('venue_name')} />}
            </Field>
            <Field label="Venue address" error={errors.venue_address?.message}>
              {(ids) => <Input {...ids} {...register('venue_address')} />}
            </Field>
          </div>

          {/* Date + time values are long ("11/21/2026 06:30 PM"), so these get
              two per row rather than three — a third column clips the AM/PM
              marker inside the form card's width. */}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Starts at" error={errors.starts_at?.message} required>
              {(ids) => (
                <Input {...ids} type="datetime-local" min={startMin} {...register('starts_at')} />
              )}
            </Field>
            <Field label="Ends at" error={errors.ends_at?.message}>
              {(ids) => (
                <Input
                  {...ids}
                  type="datetime-local"
                  min={startsAtValue || startMin}
                  {...register('ends_at')}
                />
              )}
            </Field>
            <Field label="RSVP deadline" error={errors.rsvp_deadline?.message}>
              {(ids) => (
                <Input
                  {...ids}
                  type="datetime-local"
                  min={deadlineMin}
                  max={startsAtValue || undefined}
                  {...register('rsvp_deadline')}
                />
              )}
            </Field>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Capacity" error={errors.capacity?.message} hint="Blank means unlimited.">
              {(ids) => <Input {...ids} type="number" min={1} {...register('capacity')} />}
            </Field>
            <Field label="Theme" error={errors.theme_id?.message}>
              {(ids) => (
                <Select {...ids} {...register('theme_id')}>
                  <option value="">Default theme</option>
                  {themesQuery.data?.map((theme) => (
                    <option key={theme.id} value={theme.id}>
                      {theme.name}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
            <Field label="Template" error={errors.template_id?.message}>
              {(ids) => (
                <Select {...ids} {...register('template_id')}>
                  <option value="">Default template</option>
                  {templatesQuery.data?.map((template) => (
                    <option key={template.id} value={template.id}>
                      {template.name}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button type="submit" loading={isSubmitting}>
              {isEdit ? 'Save changes' : 'Create event'}
            </Button>
            <Button variant="secondary" onClick={() => navigate('/organizer/events')}>
              Cancel
            </Button>
          </div>
        </form>
      </Card>
    </>
  );
}

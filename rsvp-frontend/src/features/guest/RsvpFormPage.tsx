import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { CalendarCheck, CalendarX, HelpCircle } from 'lucide-react';
import { Card, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Field } from '@/components/ui/Field';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { ErrorState, Skeleton } from '@/components/ui/States';
import { useInvitation } from './useInvitation';
import { submitRsvp } from '@/api/invitations';
import { toApiError } from '@/api/client';
import { QUERY_KEYS } from '@/lib/constants';
import { toast } from '@/stores/toastStore';
import type { RsvpStatus } from '@/types/enums';

const schema = z.object({
  status: z.enum(['confirmed', 'declined', 'maybe']),
  guest_count: z.coerce.number().int().min(1, 'At least one seat.').max(20),
  dietary_restrictions: z.string().max(500).optional().or(z.literal('')),
  message: z.string().max(1000).optional().or(z.literal('')),
});

type FormValues = z.input<typeof schema>;

/** 'pending' is the absence of a response, so guests only ever pick these three. */
type RsvpChoice = Extract<RsvpStatus, 'confirmed' | 'declined' | 'maybe'>;

const CHOICES: Array<{ value: RsvpChoice; label: string; description: string; icon: typeof CalendarCheck }> = [
  { value: 'confirmed', label: 'Joyfully accept', description: 'I will be there.', icon: CalendarCheck },
  { value: 'maybe', label: 'Maybe', description: 'I am not sure yet.', icon: HelpCircle },
  { value: 'declined', label: 'Regretfully decline', description: 'I cannot make it.', icon: CalendarX },
];

export function RsvpFormPage() {
  const { token, data, isLoading, isError, error, refetch } = useInvitation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [formError, setFormError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { status: 'confirmed', guest_count: 1, dietary_restrictions: '', message: '' },
  });

  const selectedStatus = watch('status');

  // Prefill from an existing response so this doubles as the edit form.
  useEffect(() => {
    if (!data?.rsvp) return;
    // 'pending' is not a choice a guest can pick — fall back to confirmed.
    const existingStatus = data.rsvp.status;
    const choice: 'confirmed' | 'declined' | 'maybe' =
      existingStatus === 'declined' || existingStatus === 'maybe' ? existingStatus : 'confirmed';

    reset({
      status: choice,
      guest_count: data.rsvp.guest_count,
      dietary_restrictions: data.rsvp.dietary_restrictions ?? '',
      message: data.rsvp.message ?? '',
    });
  }, [data?.rsvp, reset]);

  const mutation = useMutation({
    mutationFn: (values: FormValues) =>
      submitRsvp(token, {
        status: values.status as RsvpStatus,
        guest_count: Number(values.guest_count),
        dietary_restrictions: values.dietary_restrictions || null,
        message: values.message || null,
      }),
    onSuccess: (result) => {
      toast.success(
        result.rsvp.status === 'confirmed' ? 'RSVP confirmed. Your e-ticket is ready.' : 'RSVP recorded.',
      );
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.invitation(token) });
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.invitationRsvp(token) });
      navigate(`/guest/${token}/confirmation`);
    },
    onError: (caught) => {
      const apiError = toApiError(caught);
      let mapped = false;
      for (const [field, messages] of Object.entries(apiError.errors)) {
        if (field === 'guest_count' || field === 'status' || field === 'dietary_restrictions') {
          setError(field as keyof FormValues, { type: 'server', message: messages[0] });
          mapped = true;
        }
      }
      setFormError(mapped ? null : apiError.message);
    },
  });

  if (isLoading) {
    return (
      <div className="mx-auto max-w-[var(--content-narrow)]">
        <Skeleton className="h-80" />
      </div>
    );
  }

  if (isError || !data) {
    return <ErrorState message={(error as Error)?.message} onRetry={() => void refetch()} />;
  }

  const maxSeats = 1 + data.guest.plus_ones_allowed;
  const { event, permissions } = data;

  if (!permissions.rsvp_form) {
    return (
      <div className="mx-auto max-w-[var(--content-narrow)]">
        <Card>
          <CardHeader
            title="RSVP is closed"
            description="The organizer has closed responses for this event."
          />
          <p className="text-sm text-muted">
            The deadline was {event.rsvp_deadline ? new Date(event.rsvp_deadline).toLocaleString() : 'reached'}.
            Please contact the organizer directly.
          </p>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[var(--content-narrow)]">
      <Card>
        <CardHeader
          title={data.rsvp ? 'Update your RSVP' : 'Will you attend?'}
          description={`${event.title} · ${event.venue_name ?? 'venue to be announced'}`}
          actions={<Badge tone="info">{maxSeats} seat{maxSeats === 1 ? '' : 's'} available to you</Badge>}
        />

        <form onSubmit={handleSubmit((values) => mutation.mutate(values))} noValidate className="space-y-5">
          {formError && (
            <div role="alert" className="rounded-[var(--radius-sm)] bg-danger-bg p-3 text-sm text-danger">
              {formError}
            </div>
          )}

          <fieldset>
            <legend className="rsvp-label">Your response</legend>
            <div className="grid gap-2">
              {CHOICES.map((choice) => {
                const Icon = choice.icon;
                const active = selectedStatus === choice.value;

                return (
                  <label
                    key={choice.value}
                    className={`flex cursor-pointer items-start gap-3 rounded-[var(--radius-sm)] border p-3 transition ${
                      active ? 'border-primary-strong bg-primary-tint' : 'border-line hover:bg-surface'
                    }`}
                  >
                    <input
                      type="radio"
                      value={choice.value}
                      className="sr-only"
                      {...register('status')}
                      onChange={() => setValue('status', choice.value)}
                    />
                    <Icon
                      size={18}
                      aria-hidden="true"
                      className={`mt-0.5 shrink-0 ${active ? 'text-primary-strong' : 'text-muted'}`}
                    />
                    <span>
                      <span className="block text-sm font-semibold">{choice.label}</span>
                      <span className="rsvp-hint">{choice.description}</span>
                    </span>
                  </label>
                );
              })}
            </div>
            {errors.status && (
              <p role="alert" className="mt-1 text-sm text-danger">
                {errors.status.message}
              </p>
            )}
          </fieldset>

          {selectedStatus !== 'declined' && (
            <Field
              label="How many of you are coming?"
              error={errors.guest_count?.message}
              hint={`Including you — up to ${maxSeats}.`}
              required
            >
              {(ids) => (
                <Input {...ids} type="number" min={1} max={maxSeats} {...register('guest_count')} />
              )}
            </Field>
          )}

          {selectedStatus !== 'declined' && (
            <Field label="Dietary restrictions" error={errors.dietary_restrictions?.message}>
              {(ids) => (
                <Input {...ids} placeholder="Vegetarian, no nuts…" {...register('dietary_restrictions')} />
              )}
            </Field>
          )}

          <Field label="Message to the organizer" error={errors.message?.message}>
            {(ids) => (
              <Textarea {...ids} rows={3} placeholder="Optional note" {...register('message')} />
            )}
          </Field>

          <Button type="submit" fullWidth loading={isSubmitting || mutation.isPending}>
            {data.rsvp ? 'Update my RSVP' : 'Send my RSVP'}
          </Button>
        </form>
      </Card>
    </div>
  );
}

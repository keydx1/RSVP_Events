import { useEffect, useState } from 'react';
import { useFieldArray, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { CalendarCheck, CalendarX, CheckCircle2, Plus, Trash2, Users, XCircle } from 'lucide-react';
import { Card, CardHeader } from '@/components/ui/Card';
import { Button, LinkButton } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Field } from '@/components/ui/Field';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { ErrorState, Skeleton } from '@/components/ui/States';
import { useInvitation } from './useInvitation';
import { submitRsvp } from '@/api/invitations';
import { toApiError } from '@/api/client';
import { QUERY_KEYS } from '@/lib/constants';
import { formatDateTime } from '@/lib/formatters';
import { useEventClock } from '@/hooks/useEventClock';
import { toast } from '@/stores/toastStore';
import { RSVP_ATTENDANCE_LABELS, RSVP_STATUS_TONE } from '@/types/enums';
import type { Rsvp } from '@/types/models';
import type { RsvpStatus } from '@/types/enums';

const companionSchema = z.object({
  name: z.string().min(2, 'Enter the companion\'s full name.').max(180),
  email: z.string().email('Enter a valid email.').max(255).optional().or(z.literal('')),
  phone: z.string().max(40).optional().or(z.literal('')),
  dietary_restrictions: z.string().max(500).optional().or(z.literal('')),
});

const schema = z.object({
  status: z.enum(['confirmed', 'declined']),
  guest_count: z.coerce.number().int().min(1, 'At least one seat.').max(20),
  companions: z.array(companionSchema).max(20).optional(),
  // Optional head-count: guests can say how many companions they bring
  // without naming them, or leave it at 0 when coming alone.
  companion_count: z.coerce.number().int().min(0).max(20).optional(),
  dietary_restrictions: z.string().max(500).optional().or(z.literal('')),
  decline_reason: z.string().max(1000).optional().or(z.literal('')),
  message: z.string().max(1000).optional().or(z.literal('')),
});

type FormValues = z.input<typeof schema>;

/** 'pending' is the absence of a response, so guests only ever pick these two. */
type RsvpChoice = Extract<RsvpStatus, 'confirmed' | 'declined'>;

const CHOICES: Array<{ value: RsvpChoice; label: string; description: string; icon: typeof CalendarCheck }> = [
  { value: 'confirmed', label: 'Yes, I will attend', description: 'I will be there to celebrate.', icon: CalendarCheck },
  { value: 'declined', label: 'No, I cannot attend', description: 'I am unable to make it.', icon: CalendarX },
];

/**
 * The RSVP section. It is embedded directly in the invitation link and also
 * stands alone on /guest/:token/rsvp, so both entry points share one component.
 */
export function RsvpForm({
  onSaved,
  onCancel,
}: {
  onSaved?: (rsvp: Rsvp) => void;
  onCancel?: () => void;
}) {
  const { token, data, isLoading, isError, error, refetch } = useInvitation();
  // The deadline closes the form live, without waiting for the next fetch.
  const clock = useEventClock(data?.event);
  const queryClient = useQueryClient();
  const [formError, setFormError] = useState<string | null>(null);
  /** The saved response, shown as the post-submit confirmation. */
  const [saved, setSaved] = useState<Rsvp | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    setError,
    clearErrors,
    control,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      status: 'confirmed',
      guest_count: 1,
      companions: [],
      companion_count: 0,
      dietary_restrictions: '',
      decline_reason: '',
      message: '',
    },
  });

  const {
    fields: companionFields,
    append: appendCompanion,
    remove: removeCompanion,
  } = useFieldArray({ control, name: 'companions' });

  const selectedStatus = watch('status');

  // Prefill from an existing response so this doubles as the edit form.
  useEffect(() => {
    if (!data?.rsvp) return;
    const existingStatus = data.rsvp.status;
    const choice: RsvpChoice = existingStatus === 'declined' ? 'declined' : 'confirmed';

    reset({
      status: choice,
      guest_count: data.rsvp.guest_count,
      companions: (data.rsvp.companions ?? []).map((companion) => ({
        name: companion.name,
        email: companion.email ?? '',
        phone: companion.phone ?? '',
        dietary_restrictions: companion.dietary_restrictions ?? '',
      })),
      // Seats already reserved, minus the guest themselves.
      companion_count: Math.max(
        0,
        (data.rsvp.guest_count ?? 1) - 1,
        data.rsvp.companions?.length ?? 0,
      ),
      dietary_restrictions: data.rsvp.dietary_restrictions ?? '',
      decline_reason: data.rsvp.decline_reason ?? '',
      message: data.rsvp.message ?? '',
    });
  }, [data?.rsvp, reset]);

  const mutation = useMutation({
    mutationFn: (values: FormValues) => {
      // The companion list is the source of truth for the seat count, so the
      // number the guest sees, the capacity check and seating never disagree.
      const companions =
        values.status === 'declined'
          ? []
          : (values.companions ?? [])
              .filter((companion) => companion.name.trim().length > 0)
              .map((companion) => ({
                name: companion.name.trim(),
                email: companion.email?.trim() || null,
                phone: companion.phone?.trim() || null,
                dietary_restrictions: companion.dietary_restrictions?.trim() || null,
              }));

      // The count wins if it is larger than the named list, so "2 companions"
      // with no names still reserves two seats (the organizer sees them as
      // Companion 1 and Companion 2 until names are added).
      const companionCount = Math.max(
        companions.length,
        Math.max(0, Number(values.companion_count ?? 0) || 0),
      );

      return submitRsvp(token, {
        status: values.status as RsvpStatus,
        guest_count: values.status === 'declined' ? 1 : 1 + companionCount,
        companion_count: values.status === 'declined' ? 0 : companionCount,
        companions,
        dietary_restrictions:
          values.status === 'declined' ? null : values.dietary_restrictions || null,
        decline_reason:
          values.status === 'declined' ? (values.decline_reason ?? '').trim() : null,
        message: values.message || null,
      });
    },
    onSuccess: (result) => {
      setSaved(result.rsvp);
      toast.success(
        result.rsvp.status === 'confirmed'
          ? 'Your RSVP is confirmed. Your e-ticket is ready.'
          : 'Your response has been recorded.',
      );
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.invitation(token) });
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.invitationRsvp(token) });
      onSaved?.(result.rsvp);
    },
    onError: (caught) => {
      const apiError = toApiError(caught);
      let mapped = false;
      for (const [field, messages] of Object.entries(apiError.errors)) {
        if (field.startsWith('companions')) {
          // Nested paths are checked inline by zod; surfacing the server's
          // limit message once is clearer than guessing which row it belongs to.
          setFormError(messages[0]);
          mapped = true;
          continue;
        }

        if (
          field === 'guest_count' ||
          field === 'companion_count' ||
          field === 'status' ||
          field === 'dietary_restrictions' ||
          field === 'decline_reason'
        ) {
          setError(field as keyof FormValues, { type: 'server', message: messages[0] });
          mapped = true;
        }
      }
      setFormError(mapped ? null : apiError.message);
    },
  });

  /** The reason is mandatory for a decline, checked here so it stays inline. */
  const onSubmit = (values: FormValues) => {
    if (values.status === 'declined' && !values.decline_reason?.trim()) {
      setError('decline_reason', {
        type: 'manual',
        message: 'Please tell the organizer why you cannot attend.',
      });
      return;
    }

    setFormError(null);
    mutation.mutate(values);
  };

  if (isLoading) {
    return <Skeleton className="h-80" />;
  }

  if (isError || !data) {
    return <ErrorState message={(error as Error)?.message} onRetry={() => void refetch()} />;
  }

  // The server computes the effective allowance from the event policy and the
  // guest's own limit, so the form never offers more seats than are allowed.
  const companionLimit = Math.max(0, data.guest.companion_limit ?? data.guest.plus_ones_allowed);
  const maxSeats = 1 + companionLimit;
  const { event, permissions } = data;

  if (saved) {
    const attending = saved.status === 'confirmed';

    return (
      <Card>
        <div className="flex flex-col items-center py-3 text-center">
          <div
            className={`mb-3 grid h-14 w-14 place-items-center rounded-full ${
              attending ? 'bg-primary-tint text-primary-strong' : 'bg-danger-bg text-danger'
            }`}
          >
            {attending ? (
              <CheckCircle2 size={28} aria-hidden="true" />
            ) : (
              <XCircle size={28} aria-hidden="true" />
            )}
          </div>
          <h2 className="font-display text-xl font-bold">
            {attending ? "You're on the list!" : 'Your response is recorded'}
          </h2>
          <p className="rsvp-hint mt-1 max-w-sm">
            Thank you, {data.guest.name}.{' '}
            {attending
              ? 'We look forward to seeing you at the event.'
              : 'The organizer can see that you cannot make it.'}
          </p>
          <div className="mt-3">
            <Badge tone={RSVP_STATUS_TONE[saved.status]}>
              {RSVP_ATTENDANCE_LABELS[saved.status]}
            </Badge>
          </div>
        </div>

        <dl className="mt-4 grid gap-3 border-t border-line pt-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-xs text-muted">Guest</dt>
            <dd className="font-semibold">{data.guest.name}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted">Response recorded</dt>
            <dd className="font-semibold">{formatDateTime(saved.responded_at)}</dd>
          </div>
          {attending && (
            <div>
              <dt className="text-xs text-muted">Seats reserved</dt>
              <dd className="font-semibold">{saved.guest_count}</dd>
            </div>
          )}
          {attending && saved.companions && saved.companions.length > 0 && (
            <div className="sm:col-span-2">
              <dt className="text-xs text-muted">Your companions</dt>
              <dd className="font-semibold">
                {saved.companions.map((companion) => companion.name).join(', ')}
              </dd>
            </div>
          )}
          {!attending && saved.decline_reason && (
            <div className="sm:col-span-2">
              <dt className="text-xs text-muted">Reason for not attending</dt>
              <dd className="font-semibold">{saved.decline_reason}</dd>
            </div>
          )}
        </dl>

        <div className="mt-5 flex flex-wrap gap-2">
          {attending && <LinkButton to={`/guest/${token}/ticket`}>View my e-ticket</LinkButton>}
          <Button variant="secondary" onClick={() => setSaved(null)}>
            Change my response
          </Button>
          <LinkButton to={`/guest/${token}/confirmation`} variant="secondary">
            See my confirmation
          </LinkButton>
        </div>
      </Card>
    );
  }

  if (!permissions.rsvp_form || clock.rsvpClosed) {
    return (
      <Card>
        <CardHeader
          title="RSVP is closed"
          description={
            clock.rsvpClosed
              ? 'The RSVP deadline has passed.'
              : 'The organizer has closed responses for this event.'
          }
        />
        <p className="text-sm text-muted">
          The deadline was {event.rsvp_deadline ? new Date(event.rsvp_deadline).toLocaleString() : 'reached'}.
          Please contact the organizer directly.
        </p>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader
        title={data.rsvp ? 'Update your RSVP' : 'Will you attend?'}
        description={`${event.title} · ${event.venue_name ?? 'venue to be announced'}`}
        actions={
          <Badge tone="info">
            {maxSeats} seat{maxSeats === 1 ? '' : 's'} available to you
          </Badge>
        }
      />

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
        {formError && (
          <div role="alert" className="rounded-[var(--radius-sm)] bg-danger-bg p-3 text-sm text-danger">
            {formError}
          </div>
        )}

        <fieldset>
          <legend className="rsvp-label">Your response</legend>
          <p className="rsvp-hint mb-2">
            Responding as <span className="font-semibold">{data.guest.name}</span>
            {data.guest.email ? ` (${data.guest.email})` : ''}.
          </p>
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
                    onChange={() => {
                      setValue('status', choice.value);
                      if (choice.value === 'confirmed') clearErrors('decline_reason');
                    }}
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

        {selectedStatus === 'declined' && (
          <Field
            label="Why can't you make it?"
            error={errors.decline_reason?.message}
            hint="Required — the organizer will see this reason."
            required
          >
            {(ids) => (
              <Textarea
                {...ids}
                rows={3}
                placeholder="Let the organizer know why you cannot attend…"
                {...register('decline_reason')}
              />
            )}
          </Field>
        )}

        {selectedStatus !== 'declined' && companionLimit > 0 && (
          <fieldset>
            <legend className="rsvp-label">Bringing companions?</legend>
            <p className="rsvp-hint mb-2">
              {event.plus_ones_enabled
                ? `This invitation allows up to ${companionLimit} companion${companionLimit === 1 ? '' : 's'}.`
                : `You may bring up to ${companionLimit} plus-one${companionLimit === 1 ? '' : 's'}.`}{' '}
              Names are optional — the head-count alone is enough to reserve seats.
            </p>

            <Field
              label="How many companions are you bringing?"
              error={errors.companion_count?.message}
              hint="Optional. Leave 0 if you are coming alone."
            >
              {(ids) => (
                <Input
                  {...ids}
                  type="number"
                  min={0}
                  max={companionLimit}
                  {...register('companion_count')}
                />
              )}
            </Field>

            <p className="rsvp-label mt-3">Their names (optional)</p>

            <div className="space-y-3">
              {companionFields.map((field, index) => (
                <div key={field.id} className="space-y-2 rounded-[var(--radius-sm)] border border-line p-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="flex items-center gap-1.5 text-sm font-semibold">
                      <Users size={15} aria-hidden="true" />
                      Companion {index + 1}
                    </p>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => removeCompanion(index)}
                      icon={<Trash2 size={14} aria-hidden="true" />}
                    >
                      Remove
                    </Button>
                  </div>

                  <Field label="Full name" error={errors.companions?.[index]?.name?.message} required>
                    {(ids) => (
                      <Input {...ids} placeholder="Companion's full name" {...register(`companions.${index}.name`)} />
                    )}
                  </Field>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field label="Email" error={errors.companions?.[index]?.email?.message}>
                      {(ids) => (
                        <Input {...ids} type="email" placeholder="Optional" {...register(`companions.${index}.email`)} />
                      )}
                    </Field>
                    <Field label="Phone">
                      {(ids) => (
                        <Input {...ids} type="tel" placeholder="Optional" {...register(`companions.${index}.phone`)} />
                      )}
                    </Field>
                  </div>

                  <Field label="Dietary restrictions">
                    {(ids) => (
                      <Input
                        {...ids}
                        placeholder="Vegetarian, no nuts…"
                        {...register(`companions.${index}.dietary_restrictions`)}
                      />
                    )}
                  </Field>
                </div>
              ))}
            </div>

            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="mt-3"
              onClick={() => {
                appendCompanion({ name: '', email: '', phone: '', dietary_restrictions: '' });
                // A named companion is also a seat: keep the count in step.
                const next = companionFields.length + 1;
                if (Number(watch('companion_count') ?? 0) < next) {
                  setValue('companion_count', next, { shouldValidate: true });
                }
              }}
              disabled={companionFields.length >= companionLimit}
              icon={<Plus size={14} aria-hidden="true" />}
            >
              Add companion
            </Button>
          </fieldset>
        )}

        {selectedStatus !== 'declined' && companionLimit === 0 && (
          <p className="rsvp-hint">
            This invitation is for one seat. Contact the organizer if you need to bring someone.
          </p>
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

        <div className="flex flex-wrap gap-2">
          <Button type="submit" fullWidth loading={isSubmitting || mutation.isPending}>
            {data.rsvp ? 'Update my RSVP' : 'Send my RSVP'}
          </Button>
          {onCancel && (
            <Button type="button" variant="secondary" onClick={onCancel}>
              Cancel
            </Button>
          )}
        </div>
      </form>
    </Card>
  );
}

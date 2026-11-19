import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation } from '@tanstack/react-query';
import { CalendarCheck, CalendarX, CheckCircle2, XCircle } from 'lucide-react';
import { Card, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Field } from '@/components/ui/Field';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { toApiError } from '@/api/client';
import { formatDateTime } from '@/lib/formatters';
import { toast } from '@/stores/toastStore';
import { ATTENDANCE_STATUS_LABELS, ATTENDANCE_STATUS_TONE } from '@/types/enums';
import type { AttendanceStatus } from '@/types/enums';
import type { AttendancePayload } from '@/api/invitations';
import type { AttendanceResponse } from '@/types/models';

const schema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Please enter your full name.')
    .max(120, 'Please use 120 characters or fewer.'),
  // Optional head-count: blank/0 means the attendee is coming alone.
  companion_count: z.coerce
    .number()
    .int('Use a whole number.')
    .min(0, 'Cannot be negative.')
    .max(20, 'At most 20 companions.')
    .optional(),
  reason: z.string().max(1000, 'Please use 1000 characters or fewer.').optional().or(z.literal('')),
});

type FormValues = z.input<typeof schema>;

const CHOICES: Array<{
  value: AttendanceStatus;
  label: string;
  description: string;
  icon: typeof CalendarCheck;
}> = [
  {
    value: 'attending',
    label: 'I Will Attend',
    description: 'Count me in — I will be there.',
    icon: CalendarCheck,
  },
  {
    value: 'not_attending',
    label: 'I Cannot Attend',
    description: 'I am unable to make it.',
    icon: CalendarX,
  },
];

/**
 * Attendance confirmation shown under the invitation on every generated link.
 *
 * It is deliberately self-contained: the guest link and the public share link
 * pass their own submit function, so both entry points share one form, one set
 * of validations and one success message. No account is required.
 */
export function AttendanceConfirmation({
  submit,
  defaultName = '',
  eventTitle,
  className,
}: {
  submit: (payload: AttendancePayload) => Promise<AttendanceResponse>;
  /** Prefilled from a personal invitation link, editable by the attendee. */
  defaultName?: string;
  eventTitle?: string;
  className?: string;
}) {
  const [choice, setChoice] = useState<AttendanceStatus | null>(null);
  const [saved, setSaved] = useState<AttendanceResponse | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setValue,
    reset,
    setError,
    clearErrors,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { name: defaultName, reason: '', companion_count: 0 },
  });

  const mutation = useMutation({
    mutationFn: (payload: AttendancePayload) => submit(payload),
    onSuccess: (response) => {
      setSaved(response);
      setFormError(null);
      toast.success(
        response.status === 'attending'
          ? 'Your attendance has been recorded.'
          : 'Your response has been recorded.',
      );
    },
    onError: (caught) => {
      const apiError = toApiError(caught);
      let mapped = false;

      for (const [field, messages] of Object.entries(apiError.errors)) {
        if (field === 'name' || field === 'reason' || field === 'companion_count') {
          setError(field, { type: 'server', message: messages[0] });
          mapped = true;
        }
      }

      setFormError(mapped ? null : apiError.message);
    },
  });

  function choose(next: AttendanceStatus) {
    setChoice(next);
    setFormError(null);
    clearErrors();

    if (next === 'attending') {
      setValue('reason', '');
    }
  }

  const onSubmit = (values: FormValues) => {
    if (!choice) return;

    if (choice === 'not_attending' && !values.reason?.trim()) {
      setError('reason', {
        type: 'manual',
        message: 'Please tell the organizer why you cannot attend.',
      });
      return;
    }

    setFormError(null);
    mutation.mutate({
      name: values.name.trim(),
      status: choice,
      // Blank is allowed; it simply records 0 companions.
      companion_count:
        choice === 'attending' ? Math.max(0, Number(values.companion_count ?? 0) || 0) : 0,
      reason: choice === 'not_attending' ? (values.reason ?? '').trim() : null,
    });
  };

  if (saved) {
    const attending = saved.status === 'attending';

    return (
      <Card className={className}>
        <div className="flex flex-col items-center py-2 text-center" role="status" aria-live="polite">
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
          <h3 className="font-display text-lg font-bold">
            {attending ? 'Attendance confirmed' : 'Your response is recorded'}
          </h3>
          <p className="rsvp-hint mt-1 max-w-sm">
            Thank you, {saved.attendee_name}.{' '}
            {attending
              ? 'The organizer can see that you will attend.'
              : 'The organizer can see that you cannot make it.'}
          </p>
        </div>

        <dl className="mt-4 grid gap-3 border-t border-line pt-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-xs text-muted">Attendee name</dt>
            <dd className="font-semibold">{saved.attendee_name}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted">Attendance status</dt>
            <dd>
              <Badge tone={ATTENDANCE_STATUS_TONE[saved.status]}>
                {ATTENDANCE_STATUS_LABELS[saved.status]}
              </Badge>
            </dd>
          </div>
          {attending && saved.companion_count > 0 && (
            <div>
              <dt className="text-xs text-muted">Companions</dt>
              <dd className="font-semibold">
                {saved.companion_count}{' '}
                {saved.companion_count === 1 ? 'companion' : 'companions'}
              </dd>
            </div>
          )}
          <div>
            <dt className="text-xs text-muted">Date and time submitted</dt>
            <dd className="font-semibold">{formatDateTime(saved.submitted_at)}</dd>
          </div>
          {!attending && saved.reason && (
            <div className="sm:col-span-2">
              <dt className="text-xs text-muted">Reason for not attending</dt>
              <dd className="font-semibold">{saved.reason}</dd>
            </div>
          )}
        </dl>

        <div className="mt-5">
          <Button
            variant="secondary"
            onClick={() => {
              setSaved(null);
              setChoice(null);
              reset({ name: defaultName, reason: '', companion_count: 0 });
            }}
          >
            Submit another response
          </Button>
        </div>
      </Card>
    );
  }

  return (
    <Card className={className}>
      <CardHeader
        title="Attendance confirmation"
        description={
          eventTitle
            ? `Let the organizer know if you can make it to ${eventTitle}.`
            : 'Let the organizer know if you can make it.'
        }
      />

      <div role="group" aria-label="Choose your attendance" className="grid gap-2 sm:grid-cols-2">
        {CHOICES.map((item) => {
          const Icon = item.icon;
          const active = choice === item.value;

          return (
            <button
              key={item.value}
              type="button"
              aria-pressed={active}
              onClick={() => choose(item.value)}
              className={`flex items-start gap-3 rounded-[var(--radius-sm)] border p-3 text-left transition ${
                active
                  ? 'border-primary-strong bg-primary-tint'
                  : 'border-line hover:bg-surface'
              }`}
            >
              <Icon
                size={18}
                aria-hidden="true"
                className={`mt-0.5 shrink-0 ${active ? 'text-primary-strong' : 'text-muted'}`}
              />
              <span>
                <span className="block text-sm font-semibold">{item.label}</span>
                <span className="rsvp-hint">{item.description}</span>
              </span>
            </button>
          );
        })}
      </div>

      {choice && (
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-5 space-y-4">
          {formError && (
            <div role="alert" className="rounded-[var(--radius-sm)] bg-danger-bg p-3 text-sm text-danger">
              {formError}
            </div>
          )}

          <Field
            label="Full name"
            error={errors.name?.message}
            hint="The name the organizer should see on the guest list."
            required
          >
            {(ids) => <Input {...ids} autoComplete="name" placeholder="Your full name" {...register('name')} />}
          </Field>

          {choice === 'attending' && (
            <Field
              label="How many companions are you bringing?"
              error={errors.companion_count?.message}
              hint="Optional — leave it blank or 0 if you are coming alone."
            >
              {(ids) => (
                <Input
                  {...ids}
                  type="number"
                  min={0}
                  max={20}
                  inputMode="numeric"
                  placeholder="0"
                  {...register('companion_count')}
                />
              )}
            </Field>
          )}

          {choice === 'not_attending' && (
            <Field
              label="Reason for not attending"
              error={errors.reason?.message}
              hint="Required — the organizer will see this reason."
              required
            >
              {(ids) => (
                <Textarea
                  {...ids}
                  rows={3}
                  placeholder="Let the organizer know why you cannot attend…"
                  {...register('reason')}
                />
              )}
            </Field>
          )}

          <div className="flex flex-wrap gap-2">
            <Button type="submit" loading={mutation.isPending}>
              {choice === 'attending' ? 'Confirm attendance' : 'Send my response'}
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setChoice(null);
                setFormError(null);
                clearErrors();
              }}
            >
              Cancel
            </Button>
          </div>
        </form>
      )}
    </Card>
  );
}

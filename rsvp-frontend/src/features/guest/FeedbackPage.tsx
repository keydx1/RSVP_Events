import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation } from '@tanstack/react-query';
import { Star } from 'lucide-react';
import { Card, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { Textarea } from '@/components/ui/Textarea';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/States';
import { useInvitation } from './useInvitation';
import { submitFeedback } from '@/api/invitations';
import { toApiError } from '@/api/client';
import { cn } from '@/components/ui/cn';
import { toast } from '@/stores/toastStore';

const schema = z.object({
  rating: z.coerce.number().int().min(1, 'Choose a rating.').max(5),
  comment: z.string().max(2000).optional().or(z.literal('')),
  would_recommend: z.boolean(),
});

type FormValues = z.input<typeof schema>;

export function FeedbackPage() {
  const { token, data, isLoading, isError, error, refetch } = useInvitation();
  const [submitted, setSubmitted] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const {
    handleSubmit,
    setValue,
    watch,
    register,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { rating: 5, comment: '', would_recommend: true },
  });

  const rating = Number(watch('rating'));

  const mutation = useMutation({
    mutationFn: (values: FormValues) =>
      submitFeedback(token, {
        rating: Number(values.rating),
        comment: values.comment || null,
        would_recommend: values.would_recommend,
      }),
    onSuccess: () => {
      setSubmitted(true);
      toast.success('Thank you for your feedback.');
    },
    onError: (caught) => setFormError(toApiError(caught).message),
  });

  if (isLoading) {
    return (
      <div className="mx-auto max-w-[var(--content-narrow)]">
        <Skeleton className="h-72" />
      </div>
    );
  }

  if (isError || !data) {
    return <ErrorState message={(error as Error)?.message} onRetry={() => void refetch()} />;
  }

  const { event, permissions } = data;

  // Disabled until the event is over — the sidebar mirrors this rule.
  if (!permissions.feedback) {
    return (
      <div className="mx-auto max-w-[var(--content-narrow)]">
        <Card>
          <EmptyState
            title="Feedback opens after the event"
            description={`${event.title} has not finished yet. Come back afterwards to share your thoughts.`}
          />
        </Card>
      </div>
    );
  }

  if (submitted) {
    return (
      <div className="mx-auto max-w-[var(--content-narrow)]">
        <Card>
          <EmptyState
            title="Thank you!"
            description="Your feedback has been sent to the organizer."
          />
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[var(--content-narrow)]">
      <Card>
        <CardHeader
          title="How was the event?"
          description={`Your feedback about ${event.title} goes straight to the organizer.`}
        />

        <form onSubmit={handleSubmit((values) => mutation.mutate(values))} noValidate className="space-y-5">
          {formError && (
            <div role="alert" className="rounded-[var(--radius-sm)] bg-danger-bg p-3 text-sm text-danger">
              {formError}
            </div>
          )}

          <fieldset>
            <legend className="rsvp-label">Rating</legend>
            <div role="radiogroup" aria-label="Rating out of five" className="flex items-center gap-1">
              {[1, 2, 3, 4, 5].map((value) => (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={rating === value}
                  aria-label={`${value} out of 5`}
                  onClick={() => setValue('rating', value)}
                  className="rounded-[var(--radius-sm)] p-1"
                >
                  <Star
                    size={30}
                    aria-hidden="true"
                    className={cn(
                      value <= rating ? 'text-gold' : 'text-line',
                      'transition-colors',
                    )}
                    fill={value <= rating ? 'currentColor' : 'none'}
                  />
                </button>
              ))}
              <span className="ml-2 text-sm font-semibold">
                {rating}/5
                <span className="sr-only"> stars selected</span>
              </span>
            </div>
            {errors.rating && (
              <p role="alert" className="mt-1 text-sm text-danger">
                {errors.rating.message}
              </p>
            )}
          </fieldset>

          <Field label="Comments" error={errors.comment?.message} hint="Optional.">
            {(ids) => (
              <Textarea
                {...ids}
                rows={4}
                placeholder="What did you enjoy? What could be better?"
                {...register('comment')}
              />
            )}
          </Field>

          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" className="h-4 w-4 accent-[var(--green)]" {...register('would_recommend')} />
            <span>I would recommend this organizer to a friend</span>
          </label>

          <Button type="submit" fullWidth loading={isSubmitting || mutation.isPending}>
            Send feedback
          </Button>
        </form>
      </Card>
    </div>
  );
}

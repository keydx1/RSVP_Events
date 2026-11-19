import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Save, Users } from 'lucide-react';
import { Card, CardHeader } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { Input } from '@/components/ui/Input';
import { updateEvent } from '@/api/organizer';
import { toApiError } from '@/api/client';
import { toast } from '@/stores/toastStore';
import type { Event } from '@/types/models';

/**
 * Plus-one policy for one event.
 *
 * Enabling it lets guests name their companions during RSVP; the number is the
 * ceiling per invitation (the organizer can still lower it per guest in Guests).
 * Saving is explicit so toggling never changes the RSVP form mid-event by
 * accident.
 */
export function PlusOneCard({ event, onSaved }: { event: Event; onSaved: () => void }) {
  const [enabled, setEnabled] = useState(Boolean(event.plus_ones_enabled));
  const [max, setMax] = useState(String(Math.max(1, event.max_companions || 2)));

  const saveMutation = useMutation({
    mutationFn: () =>
      updateEvent(event.id, {
        plus_ones_enabled: enabled,
        max_companions: Math.min(20, Math.max(1, Number(max) || 1)),
      }),
    onSuccess: () => {
      toast.success('Plus-one settings saved.');
      onSaved();
    },
    onError: (caught) => toast.error(toApiError(caught).message),
  });

  return (
    <Card>
      <CardHeader
        title="Plus-one companions"
        description="Let guests register the people joining them, then seat and count them automatically."
        actions={<Badge tone={enabled ? 'success' : 'neutral'}>{enabled ? 'Enabled' : 'Disabled'}</Badge>}
      />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,320px)] lg:items-start">
        <div className="space-y-4">
          <label className="flex items-start gap-3 rounded-[var(--radius-sm)] border border-line p-3">
            <input
              type="checkbox"
              className="mt-1"
              checked={enabled}
              onChange={(inputEvent) => setEnabled(inputEvent.target.checked)}
            />
            <span>
              <span className="block text-sm font-semibold">Allow guests to bring companions</span>
              <span className="rsvp-hint block">
                Guests name each companion when they RSVP. Companions count towards confirmed
                attendees and take a seat of their own in the seating plan.
              </span>
            </span>
          </label>

          <div className="grid gap-3 sm:grid-cols-2">
            <Field
              label="Maximum companions per invitation"
              hint="Not counting the guest themselves."
            >
              {(ids) => (
                <Input
                  {...ids}
                  type="number"
                  min={1}
                  max={20}
                  value={max}
                  disabled={!enabled}
                  onChange={(inputEvent) => setMax(inputEvent.target.value)}
                />
              )}
            </Field>
            <Field label="Seats per invitation">
              {(ids) => (
                <Input
                  {...ids}
                  value={enabled ? `${1 + Math.min(20, Math.max(1, Number(max) || 1))} seats` : '1 seat'}
                  readOnly
                />
              )}
            </Field>
          </div>

          <Button
            onClick={() => saveMutation.mutate()}
            loading={saveMutation.isPending}
            icon={<Save size={15} aria-hidden="true" />}
          >
            Save plus-one settings
          </Button>
        </div>

        <div className="rounded-[var(--radius-sm)] border border-line p-4">
          <span className="flex items-center gap-2 text-sm font-semibold">
            <Users size={16} aria-hidden="true" />
            How it flows
          </span>
          <ol className="rsvp-hint mt-2 list-decimal space-y-1 pl-4">
            <li>Guest opens the invitation and chooses to attend.</li>
            <li>They add each companion&apos;s name, email and dietary notes.</li>
            <li>
              Confirmed attendees include companions, and the seating plan reserves one seat per
              person.
            </li>
            <li>You can add or edit companions yourself in Guests.</li>
          </ol>
        </div>
      </div>
    </Card>
  );
}

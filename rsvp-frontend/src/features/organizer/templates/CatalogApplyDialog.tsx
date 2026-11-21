import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Sparkles } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button, LinkButton } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/States';
import {
  createDesignFromCatalogTemplate,
  type CatalogTemplate,
} from '@/features/invitation/catalog';
import { listEvents, saveOrganizerTemplate } from '@/api/organizer';
import { toApiError } from '@/api/client';
import { QUERY_KEYS } from '@/lib/constants';
import { formatDateTime } from '@/lib/formatters';
import { toast } from '@/stores/toastStore';
import type { Event } from '@/types/models';

/**
 * Shared "Use for event" dialog. It creates an organizer copy of the catalog
 * design for the chosen event, so the event keeps its own real title and date.
 */
export function CatalogApplyDialog({
  item,
  onClose,
}: {
  item: CatalogTemplate | null;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [eventId, setEventId] = useState('');

  const eventsQuery = useQuery({
    queryKey: QUERY_KEYS.organizerEvents({ per_page: 100 }),
    queryFn: () => listEvents({ per_page: 100 }),
    enabled: Boolean(item),
  });

  // A fresh dialog starts with no selection, then defaults to the first event.
  useEffect(() => {
    setEventId('');
  }, [item?.id]);

  useEffect(() => {
    if (!item || eventId) return;
    const first = eventsQuery.data?.items[0];
    if (first) setEventId(String(first.id));
  }, [item, eventId, eventsQuery.data]);

  const selectedEvent = eventsQuery.data?.items.find(
    (event) => String(event.id) === eventId,
  );

  const applyMutation = useMutation({
    mutationFn: ({ catalogItem, event }: { catalogItem: CatalogTemplate; event: Event }) =>
      saveOrganizerTemplate({
        name: catalogItem.name,
        design: createDesignFromCatalogTemplate(catalogItem, event),
        event_id: event.id,
      }),
    onSuccess: (_template, { event }) => {
      toast.success(`Design applied to ${event.title}.`);
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.organizerTemplates });
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.organizerEvent(event.id) });
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.organizerEvents() });
      onClose();
    },
    onError: (caught) => toast.error(toApiError(caught).message),
  });

  function confirmApply() {
    if (!item || !selectedEvent) return;
    applyMutation.mutate({ catalogItem: item, event: selectedEvent });
  }

  return (
    <Modal
      open={Boolean(item)}
      onClose={onClose}
      title="Use this design for an event"
      description="The event's guest invitation will use this design immediately."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            onClick={confirmApply}
            loading={applyMutation.isPending}
            disabled={!item || !selectedEvent}
          >
            Apply design
          </Button>
        </>
      }
    >
      {item && (
        <div className="mb-4 rounded-[var(--radius-sm)] border border-line bg-surface p-3">
          <p className="text-sm font-semibold">{item.name}</p>
          <p className="rsvp-hint mt-0.5">
            {item.sample.headline} · {item.sample.tagline}
          </p>
          <Badge tone="mark" className="mt-2">
            Sample details
          </Badge>
        </div>
      )}

      {eventsQuery.isLoading ? (
        <Skeleton className="h-10" />
      ) : eventsQuery.isError ? (
        <ErrorState
          title="Could not load your events"
          onRetry={() => void eventsQuery.refetch()}
        />
      ) : eventsQuery.data?.items.length ? (
        <Field label="Event" required>
          {(ids) => (
            <Select
              {...ids}
              value={eventId}
              onChange={(event) => setEventId(event.target.value)}
            >
              {eventsQuery.data?.items.map((event) => (
                <option key={event.id} value={event.id}>
                  {event.title}
                  {event.starts_at ? ` — ${formatDateTime(event.starts_at)}` : ''}
                </option>
              ))}
            </Select>
          )}
        </Field>
      ) : (
        <EmptyState
          title="Create an event first"
          description="A design needs an event before it can be applied."
          icon={<Sparkles size={22} aria-hidden="true" />}
          action={
            <LinkButton to="/organizer/events/new" size="sm">
              Create an event
            </LinkButton>
          }
        />
      )}
    </Modal>
  );
}

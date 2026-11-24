import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { LayoutGrid, Palette, Plus, Sparkles } from 'lucide-react';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { Button, LinkButton } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Field } from '@/components/ui/Field';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Modal } from '@/components/ui/Modal';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/States';
import { SeatingPanel } from '@/features/organizer/SeatingPage';
import { listEvents, listOrganizerThemes, saveOrganizerTheme } from '@/api/organizer';
import { toApiError } from '@/api/client';
import { QUERY_KEYS } from '@/lib/constants';
import { toast } from '@/stores/toastStore';
import type { Theme } from '@/types/models';

export function OrganizerThemesPage() {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [primary, setPrimary] = useState('#0E7B54');
  const [accent, setAccent] = useState('#6FD6AE');
  const [error, setError] = useState<string | null>(null);
  const [seatingEventId, setSeatingEventId] = useState('');
  const [applyTheme, setApplyTheme] = useState<Theme | null>(null);
  const [applyEventId, setApplyEventId] = useState('');
  const [applyError, setApplyError] = useState<string | null>(null);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: QUERY_KEYS.organizerThemes,
    queryFn: listOrganizerThemes,
  });

  const eventsQuery = useQuery({
    queryKey: QUERY_KEYS.organizerEvents({ per_page: 100 }),
    queryFn: () => listEvents({ per_page: 100 }),
  });

  // Preselect the first event so the seating plan is usable straight away.
  useEffect(() => {
    if (seatingEventId || !eventsQuery.data?.items.length) return;
    setSeatingEventId(String(eventsQuery.data.items[0].id));
  }, [seatingEventId, eventsQuery.data]);

  /*
   * Applying a theme here is the same write the event's "Theme & template"
   * screen makes. The event picker only lists the organizer's own events, so
   * the generated invitation link immediately renders the new colours.
   */
  const applyMutation = useMutation({
    mutationFn: () => {
      if (!applyTheme) throw new Error('Choose a theme first.');
      return saveOrganizerTheme({ theme_id: applyTheme.id, event_id: Number(applyEventId) });
    },
    onSuccess: (applied) => {
      toast.success(`${applied.name} applied. The generated link now uses these colours.`);
      setApplyTheme(null);
      setApplyEventId('');
      setApplyError(null);
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.organizerThemes });
      void queryClient.invalidateQueries({ queryKey: ['organizer', 'events'] });
      void queryClient.invalidateQueries({ queryKey: ['organizer', 'event'] });
    },
    onError: (caught) => setApplyError(toApiError(caught).message),
  });

  function openApply(theme: Theme) {
    setApplyTheme(theme);
    setApplyEventId(seatingEventId || String(eventsQuery.data?.items[0]?.id ?? ''));
    setApplyError(null);
  }

  const createMutation = useMutation({
    mutationFn: () => saveOrganizerTheme({ name, colors: { primary, accent } }),
    onSuccess: () => {
      toast.success('Theme saved to your library.');
      setOpen(false);
      setName('');
      setError(null);
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.organizerThemes });
    },
    onError: (caught) => setError(toApiError(caught).errors.name?.[0] ?? toApiError(caught).message),
  });

  return (
    <>
      <PageHeader
        title="Themes"
        description="Global presets you can use, the themes you have saved, and the seating plan for each event."
        actions={
          <Button onClick={() => setOpen(true)} icon={<Plus size={16} aria-hidden="true" />}>
            New theme
          </Button>
        }
      />

      {isLoading ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <Skeleton key={index} className="h-32" />
          ))}
        </div>
      ) : isError ? (
        <ErrorState onRetry={() => void refetch()} />
      ) : !data?.length ? (
        <Card>
          <EmptyState
            title="No themes available"
            description="Create your first theme to brand an invitation."
            icon={<Palette size={22} aria-hidden="true" />}
            action={<Button onClick={() => setOpen(true)}>New theme</Button>}
          />
        </Card>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {data.map((theme) => (
            <li key={theme.id}>
              <Card>
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-display font-bold">{theme.name}</h3>
                  <Badge tone={theme.scope === 'global' ? 'info' : 'success'}>
                    {theme.scope === 'global' ? 'Preset' : 'Mine'}
                  </Badge>
                </div>
                <div className="mt-3 flex items-center gap-1.5">
                  {[theme.colors?.primary, theme.colors?.accent, theme.colors?.bg, theme.colors?.ink]
                    .filter(Boolean)
                    .map((color, index) => (
                      <span
                        key={index}
                        aria-hidden="true"
                        className="h-6 w-6 rounded-full border border-line"
                        style={{ background: color as string }}
                      />
                    ))}
                </div>
                <Button
                  className="mt-3 w-full"
                  size="sm"
                  variant="secondary"
                  onClick={() => openApply(theme)}
                  icon={<Sparkles size={14} aria-hidden="true" />}
                >
                  Apply to an event
                </Button>
                <p className="rsvp-hint mt-2">
                  Colours appear in the generated invitation and share link.
                </p>
              </Card>
            </li>
          ))}
        </ul>
      )}

      {/* ── Seating arrangement, kept with the event's look and feel ─── */}
      <section className="mt-8 space-y-3 border-t border-line pt-6">
        <div>
          <h2 className="flex items-center gap-2 font-display text-lg font-bold">
            <LayoutGrid size={18} aria-hidden="true" /> Seating arrangement
          </h2>
          <p className="rsvp-hint mt-0.5">
            Pick an event, then build its tables, seat guests and watch the room fill up.
          </p>
        </div>

        {eventsQuery.isLoading ? (
          <Skeleton className="h-11" />
        ) : eventsQuery.isError ? (
          <Card>
            <ErrorState onRetry={() => void eventsQuery.refetch()} />
          </Card>
        ) : !eventsQuery.data?.items.length ? (
          <Card>
            <EmptyState
              title="No events to seat yet"
              description="Create an event first, then come back here to arrange its tables."
              icon={<LayoutGrid size={22} aria-hidden="true" />}
              action={<LinkButton to="/organizer/events/new">Create an event</LinkButton>}
            />
          </Card>
        ) : (
          <>
            <div className="sm:max-w-sm">
              <Field label="Event">
                {(ids) => (
                  <Select
                    {...ids}
                    value={seatingEventId}
                    onChange={(event) => setSeatingEventId(event.target.value)}
                  >
                    {eventsQuery.data?.items.map((event) => (
                      <option key={event.id} value={event.id}>
                        {event.title}
                      </option>
                    ))}
                  </Select>
                )}
              </Field>
            </div>

            {seatingEventId && (
              /* Remount per event so no form or draft assignment leaks across. */
              <SeatingPanel key={seatingEventId} eventId={seatingEventId} />
            )}
          </>
        )}
      </section>

      <Modal
        open={Boolean(applyTheme)}
        onClose={() => setApplyTheme(null)}
        title="Apply theme to an event"
        description={
          applyTheme
            ? `${applyTheme.name} will brand this event's pages and its generated links.`
            : undefined
        }
        footer={
          <>
            <Button variant="secondary" onClick={() => setApplyTheme(null)}>
              Cancel
            </Button>
            <Button
              onClick={() => applyMutation.mutate()}
              loading={applyMutation.isPending}
              disabled={!applyEventId}
              icon={<Sparkles size={16} aria-hidden="true" />}
            >
              Apply theme
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          {applyError && (
            <div role="alert" className="rounded-[var(--radius-sm)] bg-danger-bg p-3 text-sm text-danger">
              {applyError}
            </div>
          )}

          {eventsQuery.isLoading ? (
            <Skeleton className="h-11" />
          ) : !eventsQuery.data?.items.length ? (
            <p className="rsvp-hint">
              Create an event first, then come back to apply a theme to it.
            </p>
          ) : (
            <Field label="Event" required>
              {(ids) => (
                <Select
                  {...ids}
                  value={applyEventId}
                  onChange={(inputEvent) => setApplyEventId(inputEvent.target.value)}
                >
                  <option value="">Choose an event…</option>
                  {eventsQuery.data?.items.map((event) => (
                    <option key={event.id} value={event.id}>
                      {event.title}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
          )}

          {applyTheme && (
            <div className="flex flex-wrap items-center gap-2 rounded-[var(--radius-sm)] border border-line p-3">
              {[
                applyTheme.colors?.primary,
                applyTheme.colors?.accent,
                applyTheme.colors?.bg,
                applyTheme.colors?.ink,
              ]
                .filter(Boolean)
                .map((color, index) => (
                  <span
                    key={index}
                    aria-hidden="true"
                    className="h-6 w-6 rounded-full border border-line"
                    style={{ background: color as string }}
                  />
                ))}
              <span className="text-sm font-semibold">{applyTheme.name}</span>
            </div>
          )}
        </div>
      </Modal>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="New custom theme"
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => createMutation.mutate()}
              loading={createMutation.isPending}
              disabled={name.trim().length < 2}
            >
              Save theme
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          {error && (
            <div role="alert" className="rounded-[var(--radius-sm)] bg-danger-bg p-3 text-sm text-danger">
              {error}
            </div>
          )}

          <Field label="Theme name" required>
            {(ids) => <Input {...ids} value={name} onChange={(event) => setName(event.target.value)} />}
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Primary">
              {(ids) => (
                <input
                  {...ids}
                  type="color"
                  value={primary}
                  onChange={(event) => setPrimary(event.target.value)}
                  className="rsvp-input h-11 p-1"
                />
              )}
            </Field>
            <Field label="Accent">
              {(ids) => (
                <input
                  {...ids}
                  type="color"
                  value={accent}
                  onChange={(event) => setAccent(event.target.value)}
                  className="rsvp-input h-11 p-1"
                />
              )}
            </Field>
          </div>
        </div>
      </Modal>
    </>
  );
}

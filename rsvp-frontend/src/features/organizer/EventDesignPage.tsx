import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Palette, Pencil, Sparkles } from 'lucide-react';
import { BackLink } from '@/components/ui/BackLink';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card, CardHeader } from '@/components/ui/Card';
import { Button, LinkButton } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Field } from '@/components/ui/Field';
import { Input } from '@/components/ui/Input';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/States';
import { InvitationCanvas } from '@/features/invitation/InvitationCanvas';
import { EventBanner, bannerFromEvent } from '@/features/invitation/EventBanner';
import { BannerEditor } from './BannerEditor';
import { PlusOneCard } from './PlusOneCard';
import { designFromTemplate } from '@/features/invitation/designFromTemplate';
import { findCatalogTemplate } from '@/features/invitation/catalog';
import { SAMPLE_EVENT, createDesignFromPreset } from '@/features/invitation/presets';
import {
  getEvent,
  listOrganizerTemplates,
  listOrganizerThemes,
  saveOrganizerTemplate,
  saveOrganizerTheme,
} from '@/api/organizer';
import { toApiError } from '@/api/client';
import { QUERY_KEYS } from '@/lib/constants';
import { toast } from '@/stores/toastStore';
import type { Template } from '@/types/models';

/**
 * "Theme & template" for one event.
 *
 * Both libraries feed this screen: the theme decides the event's colours, and
 * the template decides the invitation itself. The preview is rendered by the
 * same `InvitationCanvas` the guest receives — presets, photos, orientation and
 * typography included — so what the organizer approves here is what guests see.
 * Editing happens in the design editor, which saves back onto this event.
 */
export function EventDesignPage() {
  const { id } = useParams<{ id: string }>();
  const eventId = id ?? '';
  const queryClient = useQueryClient();

  const [customName, setCustomName] = useState('');
  const [primary, setPrimary] = useState('#0E7B54');
  const [accent, setAccent] = useState('#6FD6AE');

  const eventQuery = useQuery({
    queryKey: QUERY_KEYS.organizerEvent(eventId),
    queryFn: () => getEvent(eventId),
    enabled: Boolean(eventId),
  });

  const themesQuery = useQuery({
    queryKey: QUERY_KEYS.organizerThemes,
    queryFn: listOrganizerThemes,
  });

  const templatesQuery = useQuery({
    queryKey: QUERY_KEYS.organizerTemplates,
    queryFn: listOrganizerTemplates,
  });

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.organizerEvent(eventId) });
    void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.organizerThemes });
    void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.organizerTemplates });
  };

  const applyThemeMutation = useMutation({
    mutationFn: (themeId: number) => saveOrganizerTheme({ theme_id: themeId, event_id: Number(eventId) }),
    onSuccess: () => {
      toast.success('Theme applied to this event.');
      void invalidate();
    },
    onError: (error) => toast.error(toApiError(error).message),
  });

  const createThemeMutation = useMutation({
    mutationFn: () =>
      saveOrganizerTheme({
        name: customName,
        colors: { primary, accent },
        event_id: Number(eventId),
      }),
    onSuccess: () => {
      toast.success('Custom theme saved and applied.');
      setCustomName('');
      void invalidate();
    },
    onError: (error) => toast.error(toApiError(error).message),
  });

  const applyTemplateMutation = useMutation({
    mutationFn: (template: Template) => {
      const target = eventQuery.data;
      if (!target) throw new Error('Event is not ready yet.');

      const design = designFromTemplate(template);
      const catalog = findCatalogTemplate(design.preset);

      // A catalog design saved to the library may still carry its sample
      // headline. Rebuild an event-specific copy instead of applying the
      // sample name to this event.
      if (catalog && design.headline === catalog.sample.headline) {
        return saveOrganizerTemplate({
          name: catalog.name,
          design: {
            ...design,
            headline: target.title.trim() || design.headline,
            message: target.description?.trim().slice(0, 320) || design.message,
          },
          event_id: target.id,
        });
      }

      return saveOrganizerTemplate({ template_id: template.id, event_id: target.id });
    },
    onSuccess: () => {
      toast.success('Template applied to this event.');
      void invalidate();
    },
    onError: (error) => toast.error(toApiError(error).message),
  });

  if (eventQuery.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-72" />
      </div>
    );
  }

  if (eventQuery.isError || !eventQuery.data) {
    return <ErrorState title="Event not found" onRetry={() => void eventQuery.refetch()} />;
  }

  const event = eventQuery.data;
  // Saved rows only; the ready-made designs live in the library gallery.
  const myTemplates = (templatesQuery.data ?? []).filter((template) => template.scope !== 'global');
  // The applied design, or the default preset while the event has no design yet.
  const currentDesign = event.template
    ? designFromTemplate(event.template)
    : createDesignFromPreset('garden', event);
  const themeName = event.theme?.name ?? 'No theme applied';
  const designHref = `/organizer/events/${eventId}/invitation`;

  return (
    <>
      <PageHeader
        title="Theme & template"
        description="The invitation guests receive, and the theme that brands it. Both come straight from your libraries."
        breadcrumb={<BackLink to={`/organizer/events/${eventId}`} label="Back to event" />}
        actions={
          <LinkButton to={designHref} icon={<Pencil size={16} aria-hidden="true" />}>
            Edit design
          </LinkButton>
        }
      />

      <div className="space-y-4">
        {/* ── What guests get right now ─────────────────────────────── */}
        <Card>
          <CardHeader
            title="Current invitation"
            description="Rendered by the same canvas guests see — portrait or landscape, photo and all."
            actions={
              <Badge tone={event.template ? 'success' : 'neutral'}>
                {event.template?.name ?? 'Default design'}
              </Badge>
            }
          />

          <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,320px)] lg:items-start">
            <div
              className={`mx-auto w-full space-y-3 ${
                currentDesign.orientation === 'landscape' ? 'max-w-[620px]' : 'max-w-[360px]'
              }`}
            >
              <EventBanner banner={bannerFromEvent(event)} />
              <InvitationCanvas design={currentDesign} event={event} />
            </div>

            <div className="space-y-4">
              <div>
                <p className="rsvp-label">Theme</p>
                <p className="mt-1 text-sm font-semibold">{themeName}</p>
                <span className="mt-2 flex items-center gap-1.5">
                  {[
                    event.theme?.colors?.primary,
                    event.theme?.colors?.accent,
                    event.theme?.colors?.bg,
                    event.theme?.colors?.ink,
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
                </span>
              </div>

              <p className="rsvp-hint">
                Pick a theme or template below, then open the design editor to change the artwork,
                photo and wording. Saving there applies it to this event straight away.
              </p>

              <div className="flex flex-wrap gap-2">
                <LinkButton to={designHref} size="sm" icon={<Pencil size={14} aria-hidden="true" />}>
                  Edit design
                </LinkButton>
                <LinkButton to="/organizer/templates" size="sm" variant="secondary">
                  Templates library
                </LinkButton>
                <LinkButton to="/organizer/themes" size="sm" variant="secondary">
                  Themes library
                </LinkButton>
              </div>
            </div>
          </div>
        </Card>

        {/* ── Banner customisation ─────────────────────────────────── */}
        <BannerEditor key={`banner-${event.id}-${event.banner_path ?? 'none'}`} event={event} onSaved={invalidate} />

        <div className="grid gap-4 lg:grid-cols-2">
          {/* ── Theme library ───────────────────────────────────────── */}
          <Card>
            <CardHeader
              title="Theme"
              description="Global presets plus the themes you saved. Applying one restyles the event."
            />

            {themesQuery.isLoading ? (
              <Skeleton className="h-32" />
            ) : themesQuery.isError ? (
              <ErrorState onRetry={() => void themesQuery.refetch()} />
            ) : !themesQuery.data?.length ? (
              <EmptyState
                title="No themes yet"
                description="Create one below, or manage the library."
                icon={<Palette size={22} aria-hidden="true" />}
              />
            ) : (
              <ul className="grid gap-2 sm:grid-cols-2">
                {themesQuery.data.map((theme) => {
                  const applied = event.theme_id === theme.id;
                  return (
                    <li key={theme.id}>
                      <button
                        type="button"
                        onClick={() => applyThemeMutation.mutate(theme.id)}
                        disabled={applyThemeMutation.isPending}
                        aria-pressed={applied}
                        className={`w-full rounded-[var(--radius-sm)] border p-3 text-left transition hover:bg-surface disabled:opacity-60 ${
                          applied ? 'border-primary-strong bg-surface' : 'border-line'
                        }`}
                      >
                        <span className="flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold">{theme.name}</span>
                          {applied ? (
                            <Badge tone="success" icon={<Check size={11} aria-hidden="true" />}>
                              Applied
                            </Badge>
                          ) : (
                            theme.scope === 'organizer' && <Badge tone="neutral">Mine</Badge>
                          )}
                        </span>
                        <span className="mt-2 flex items-center gap-1.5">
                          {[theme.colors?.primary, theme.colors?.accent, theme.colors?.bg, theme.colors?.ink]
                            .filter(Boolean)
                            .map((color, index) => (
                              <span
                                key={index}
                                aria-hidden="true"
                                className="h-5 w-5 rounded-full border border-line"
                                style={{ background: color as string }}
                              />
                            ))}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>

          {/* ── Template library ────────────────────────────────────── */}
          <Card>
            <CardHeader
              title="Template"
              description="Saved designs from your library. Applying one swaps the invitation."
              actions={
                <LinkButton to="/organizer/templates" size="sm" variant="secondary">
                  Manage
                </LinkButton>
              }
            />

            {templatesQuery.isLoading ? (
              <Skeleton className="h-32" />
            ) : templatesQuery.isError ? (
              <ErrorState onRetry={() => void templatesQuery.refetch()} />
            ) : myTemplates.length === 0 ? (
              <EmptyState
                title="No saved templates yet"
                description="Design one in the templates library, then apply it here."
                icon={<Sparkles size={22} aria-hidden="true" />}
                action={
                  <LinkButton to="/organizer/templates" size="sm">
                    Open templates
                  </LinkButton>
                }
              />
            ) : (
              <ul className="grid gap-2 sm:grid-cols-2">
                {myTemplates.map((template) => {
                  const applied = event.template_id === template.id;
                  return (
                    <li key={template.id} className="rounded-[var(--radius-sm)] border border-line p-2">
                      <div aria-hidden="true" className="w-full overflow-hidden rounded-[8px]">
                        <InvitationCanvas design={designFromTemplate(template)} event={SAMPLE_EVENT} />
                      </div>

                      <p className="mt-2 truncate text-sm font-semibold" title={template.name}>
                        {template.name}
                      </p>

                      <div className="mt-2 flex items-center gap-1.5">
                        {applied ? (
                          <Badge tone="success" icon={<Check size={11} aria-hidden="true" />}>
                            Applied
                          </Badge>
                        ) : (
                          <Button
                            size="sm"
                            variant="secondary"
                            className="flex-1"
                            loading={applyTemplateMutation.isPending}
                            onClick={() => applyTemplateMutation.mutate(template)}
                          >
                            Apply
                          </Button>
                        )}
                        <LinkButton
                          to={`/organizer/templates/${template.id}`}
                          size="sm"
                          variant="ghost"
                          aria-label={`Edit ${template.name}`}
                        >
                          <Pencil size={14} aria-hidden="true" />
                        </LinkButton>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>
        </div>

        {/* ── Plus-one companion policy ──────────────────────────────── */}
        <PlusOneCard event={event} onSaved={invalidate} />

        {/* ── Custom theme ──────────────────────────────────────────── */}
        <Card>
          <CardHeader
            title="Create a theme"
            description="Saved as an organizer-scoped theme and applied to this event."
          />
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,320px)]">
            <div className="space-y-4">
              <Field label="Theme name" required>
                {(ids) => (
                  <Input
                    {...ids}
                    value={customName}
                    placeholder="My autumn theme"
                    onChange={(inputEvent) => setCustomName(inputEvent.target.value)}
                  />
                )}
              </Field>

              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Primary">
                  {(ids) => (
                    <input
                      {...ids}
                      type="color"
                      value={primary}
                      onChange={(inputEvent) => setPrimary(inputEvent.target.value)}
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
                      onChange={(inputEvent) => setAccent(inputEvent.target.value)}
                      className="rsvp-input h-11 p-1"
                    />
                  )}
                </Field>
              </div>

              <Button
                onClick={() => createThemeMutation.mutate()}
                loading={createThemeMutation.isPending}
                disabled={customName.trim().length < 2}
                icon={<Palette size={16} aria-hidden="true" />}
              >
                Save &amp; apply custom theme
              </Button>
            </div>

            {/* Theme colours brand the event's pages; the invitation keeps its
                own palette, so preview the pair here rather than the canvas. */}
            <div className="rounded-[var(--radius-sm)] border border-line p-4">
              <p className="text-sm font-semibold">{customName.trim() || 'Your theme'}</p>
              <span className="mt-3 flex h-16 overflow-hidden rounded-[8px] border border-line">
                <span className="flex-1" style={{ background: primary }} />
                <span className="flex-1" style={{ background: accent }} />
              </span>
              <p className="rsvp-hint mt-3">
                Primary and accent colours for the event pages. The invitation itself keeps the
                template&apos;s palette — change that in the design editor.
              </p>
            </div>
          </div>
        </Card>
      </div>
    </>
  );
}

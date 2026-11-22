import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { BackLink } from '@/components/ui/BackLink';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Check, Copy, Link2, Mail, Send } from 'lucide-react';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Field } from '@/components/ui/Field';
import { Input } from '@/components/ui/Input';
import { InvitationCanvas } from '@/features/invitation/InvitationCanvas';
import { getEvent, sendInvitations, shareInvitations, type SendInvitationsResult, type ShareResult } from '@/api/organizer';
import { toApiError } from '@/api/client';
import { QUERY_KEYS } from '@/lib/constants';
import { toast } from '@/stores/toastStore';
import { formatDateTime } from '@/lib/formatters';

export function InvitationsPage() {
  const { id } = useParams<{ id: string }>();
  const eventId = id ?? '';
  const [sent, setSent] = useState<SendInvitationsResult | null>(null);
  const [share, setShare] = useState<ShareResult | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  // The invitation preview is the event's applied design: the same template the
  // guest page renders for every generated link.
  const eventQuery = useQuery({
    queryKey: QUERY_KEYS.organizerEvent(eventId),
    queryFn: () => getEvent(eventId),
    enabled: Boolean(eventId),
  });

  const sendMutation = useMutation({
    mutationFn: () => sendInvitations(eventId, { all: true }),
    onSuccess: (data) => {
      setSent(data);
      toast.success(`${data.sent} invitation(s) queued.`);
    },
    onError: (error) => toast.error(toApiError(error).message),
  });

  const shareMutation = useMutation({
    mutationFn: () => shareInvitations(eventId),
    onSuccess: (data) => setShare(data),
    onError: (error) => toast.error(toApiError(error).message),
  });

  // Links always point at the app that is currently open (the Vite origin in
  // development, the deployed domain in production). The API host only serves
  // /api, so its absolute URLs would 404 in a browser.
  const guestInvitationUrl = (token: string) =>
    `${window.location.origin}/guest/${token}/invitation`;
  const publicEventUrl = share ? `${window.location.origin}/guest/public/${share.slug}` : '';
  const appliedDesign = eventQuery.data?.template?.design ?? null;

  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(value);
      toast.success('Copied to clipboard.');
      window.setTimeout(() => setCopied(null), 2500);
    } catch {
      toast.info(value);
    }
  }

  return (
    <>
      <PageHeader
        title="Invitations"
        description="Send every guest their personal invitation link, or share the public event link."
        breadcrumb={<BackLink to={`/organizer/events/${eventId}`} label="Back to event" />}
      />

      {eventQuery.data && (
        <Card className="mb-4">
          <CardHeader
            title="Invitation preview"
            description="Every generated link opens this exact design — the same photo, wording and orientation."
            actions={
              <Badge tone="info">
                {eventQuery.data.template?.design?.orientation === 'landscape'
                  ? 'Landscape'
                  : 'Portrait'}
              </Badge>
            }
          />

          {appliedDesign ? (
            <div
              className={`mx-auto ${
                appliedDesign.orientation === 'landscape' ? 'max-w-[760px]' : 'max-w-[360px]'
              }`}
            >
              <InvitationCanvas design={appliedDesign} event={eventQuery.data} />
            </div>
          ) : (
            <p className="rsvp-hint">
              This event has no designed invitation yet.{' '}
              <Link to={`/organizer/events/${eventId}/invitation`} className="rsvp-link">
                Design it now
              </Link>{' '}
              so every generated link shows your chosen template.
            </p>
          )}
        </Card>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader
            title="Send personal invitations"
            description="Marks every guest as invited and returns their unique link."
          />
          <Button
            onClick={() => sendMutation.mutate()}
            loading={sendMutation.isPending}
            icon={<Send size={16} aria-hidden="true" />}
          >
            Send to all guests
          </Button>

          {sent && (
            <div className="mt-4">
              <p className="text-sm font-semibold">{sent.sent} invitation(s) ready</p>
              <ul className="mt-2 max-h-72 space-y-2 overflow-y-auto">
                {sent.invitations.map((invitation) => (
                  <li
                    key={invitation.guest_id}
                    className="flex items-center gap-2 rounded-[var(--radius-sm)] border border-line p-2"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{invitation.name}</span>
                      <span className="block truncate text-xs text-muted">{invitation.email ?? 'no email'}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => void copy(guestInvitationUrl(invitation.token))}
                      aria-label={`Copy invitation link for ${invitation.name}`}
                      className="rounded-[var(--radius-sm)] p-1.5 text-muted hover:bg-surface hover:text-ink"
                    >
                      {copied === guestInvitationUrl(invitation.token) ? (
                        <Check size={15} aria-hidden="true" className="text-primary-strong" />
                      ) : (
                        <Copy size={15} aria-hidden="true" />
                      )}
                    </button>
                  </li>
                ))}
              </ul>

              {sent.truncated && (
                <p className="rsvp-hint mt-2">
                  Showing the first 200 personal links. Every guest is marked invited — use the
                  public share link for a list this large.
                </p>
              )}
            </div>
          )}
        </Card>

        <Card>
          <CardHeader
            title="Share the event link"
            description="A single public link you can post anywhere."
          />
          <Button
            variant="secondary"
            onClick={() => shareMutation.mutate()}
            loading={shareMutation.isPending}
            icon={<Link2 size={16} aria-hidden="true" />}
          >
            Generate share link
          </Button>

          {share && (
            <div className="mt-4 space-y-4">
              <Field label="Public event link">
                {(ids) => (
                  <div className="flex gap-2">
                    <Input {...ids} readOnly value={publicEventUrl} />
                    <Button variant="secondary" onClick={() => void copy(publicEventUrl)}>
                      Copy
                    </Button>
                  </div>
                )}
              </Field>

              <dl className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <dt className="text-xs text-muted">Guests total</dt>
                  <dd className="font-semibold">{share.guests_total}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted">Invitations sent</dt>
                  <dd className="font-semibold">{share.guests_invited}</dd>
                </div>
                <div className="col-span-2">
                  <dt className="text-xs text-muted">RSVP deadline</dt>
                  <dd className="font-semibold">{formatDateTime(share.rsvp_deadline)}</dd>
                </div>
              </dl>

              <p className="rsvp-hint flex items-start gap-2">
                <Mail size={14} aria-hidden="true" className="mt-0.5 shrink-0" />
                Mail is delivered through the queue (MAIL_MAILER=log in development), so nothing is sent to
                real inboxes until a mailer is configured.
              </p>
            </div>
          )}
        </Card>
      </div>
    </>
  );
}

import { useQuery } from '@tanstack/react-query';
import { QRCodeSVG } from 'qrcode.react';
import { Download, Eye, Printer } from 'lucide-react';
import { Card, CardHeader } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button, ExternalLinkButton, LinkButton } from '@/components/ui/Button';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/States';
import { useInvitation } from './useInvitation';
import { calendarUrl, getTicket, ticketPdfUrl } from '@/api/invitations';
import { QUERY_KEYS } from '@/lib/constants';
import { formatDateTime } from '@/lib/formatters';

export function TicketPage() {
  const { token, data: invitation, isLoading: invitationLoading } = useInvitation();

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: QUERY_KEYS.invitationTicket(token),
    queryFn: () => getTicket(token),
    // Always reachable: the page explains the next step when no ticket exists
    // yet instead of locking the feature in the sidebar.
    enabled: Boolean(token),
    retry: false,
  });

  if (invitationLoading) {
    return (
      <div className="mx-auto max-w-[var(--content-narrow)]">
        <Skeleton className="h-96" />
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="mx-auto max-w-[var(--content-narrow)]">
        <Skeleton className="h-96" />
      </div>
    );
  }

  if (isError || !data) {
    // A ticket only exists after a confirmed RSVP; the page stays open and
    // points at the form rather than hiding the feature.
    if (!invitation?.permissions.ticket) {
      return (
        <div className="mx-auto max-w-[var(--content-narrow)]">
          <Card>
            <EmptyState
              title="Your e-ticket is not ready yet"
              description="Confirm your RSVP and the ticket with its QR code appears here."
              action={<LinkButton to={`/guest/${token}/rsvp`}>Go to the RSVP form</LinkButton>}
            />
          </Card>
        </div>
      );
    }

    return <ErrorState message={(error as Error)?.message} onRetry={() => void refetch()} />;
  }

  const { ticket, event, guest } = data;
  const pdfUrl = ticketPdfUrl(token);

  return (
    <div className="mx-auto max-w-[var(--content-narrow)] space-y-4">
      <Card>
        <CardHeader
          title="Your e-ticket"
          description="Present this at the entrance — printed or on your phone."
          actions={
            ticket.is_checked_in ? (
              <Badge tone="success">Checked in</Badge>
            ) : (
              <Badge tone="mark">Not scanned yet</Badge>
            )
          }
        />

        <div className="rounded-[var(--radius-lg)] border border-line p-5 text-center">
          <p className="text-xs tracking-[0.2em] text-muted uppercase">E-ticket</p>
          <h3 className="font-display mt-1 text-xl font-bold">{event.title}</h3>
          <p className="rsvp-hint">
            {formatDateTime(event.starts_at)}
            {event.venue_name ? ` · ${event.venue_name}` : ''}
          </p>

          <div className="mt-5 inline-block rounded-[var(--radius-sm)] bg-white p-4">
            {/* The QR encodes the opaque ticket code the scanner reads. */}
            <QRCodeSVG
              value={ticket.qr_payload ?? ticket.ticket_code}
              size={196}
              level="M"
              aria-label={`QR code for ticket ${ticket.ticket_code}`}
            />
          </div>

          <p className="font-display mt-4 text-2xl font-bold tracking-[0.15em] text-primary-strong">
            {ticket.ticket_code}
          </p>
          <p className="rsvp-hint mt-1">
            {guest.name} · {1 + guest.plus_ones_allowed} seat(s) allowed
          </p>
        </div>

        <div className="mt-5 flex flex-wrap gap-2">
          <ExternalLinkButton
            href={pdfUrl}
            download={`ticket-${ticket.ticket_code}.pdf`}
            variant="secondary"
            icon={<Download size={16} aria-hidden="true" />}
          >
            Download PDF
          </ExternalLinkButton>
          <ExternalLinkButton
            href={pdfUrl}
            newTab
            variant="secondary"
            icon={<Eye size={16} aria-hidden="true" />}
          >
            Open PDF
          </ExternalLinkButton>
          <Button
            variant="secondary"
            onClick={() => window.print()}
            icon={<Printer size={16} aria-hidden="true" />}
          >
            Print
          </Button>
          <ExternalLinkButton
            href={calendarUrl(token)}
            variant="ghost"
            icon={<Download size={16} aria-hidden="true" />}
          >
            Add to calendar
          </ExternalLinkButton>
        </div>

        <p className="rsvp-hint mt-3">
          Your PDF is saved as{' '}
          <span className="font-semibold text-ink">ticket-{ticket.ticket_code}.pdf</span> in your
          browser&apos;s Downloads folder. Use <span className="font-semibold text-ink">Open PDF</span> to
          view it before saving.
        </p>

        <p className="rsvp-hint mt-2">
          The QR is scanned once. A second scan is recorded as a duplicate and does not count as attendance.
        </p>
      </Card>
    </div>
  );
}

import { api, ensureCsrf } from './client';
import type { ApiEnvelope } from '@/types/api';
import type { RsvpStatus } from '@/types/enums';
import type {
  Event,
  Feedback,
  Guest,
  GuestPermissions,
  InvitationBundle,
  Rsvp,
  Ticket,
} from '@/types/models';

/** G1 — the invitation landing bundle. */
export async function getInvitation(token: string): Promise<InvitationBundle> {
  const { data } = await api.get<ApiEnvelope<InvitationBundle>>(`/api/invitations/${token}`);
  return data.data;
}

/** G3 — the current RSVP plus its ticket. */
export async function getInvitationRsvp(
  token: string,
): Promise<{ rsvp: Rsvp; event: Event; ticket: Ticket | null } | null> {
  const { data } = await api.get<ApiEnvelope<{ rsvp: Rsvp; event: Event; ticket: Ticket | null } | null>>(
    `/api/invitations/${token}/rsvp`,
  );
  return data.data;
}

export interface RsvpPayload {
  status: RsvpStatus;
  guest_count?: number;
  dietary_restrictions?: string | null;
  message?: string | null;
}

/** G2 — submit an RSVP. */
export async function submitRsvp(
  token: string,
  payload: RsvpPayload,
): Promise<{ rsvp: Rsvp; ticket: Ticket | null; permissions: GuestPermissions }> {
  await ensureCsrf();
  const { data } = await api.post<
    ApiEnvelope<{ rsvp: Rsvp; ticket: Ticket | null; permissions: GuestPermissions }>
  >(`/api/invitations/${token}/rsvp`, payload);
  return data.data;
}

/** G4 — update the RSVP. */
export async function updateRsvp(
  token: string,
  payload: RsvpPayload,
): Promise<{ rsvp: Rsvp; ticket: Ticket | null }> {
  await ensureCsrf();
  const { data } = await api.put<ApiEnvelope<{ rsvp: Rsvp; ticket: Ticket | null }>>(
    `/api/invitations/${token}/rsvp`,
    payload,
  );
  return data.data;
}

/** G4 — cancel the RSVP. */
export async function cancelRsvp(token: string): Promise<void> {
  await ensureCsrf();
  await api.delete(`/api/invitations/${token}/rsvp`);
}

/** G5 — e-ticket + QR. */
export async function getTicket(token: string): Promise<{ ticket: Ticket; event: Event; guest: Guest }> {
  const { data } = await api.get<ApiEnvelope<{ ticket: Ticket; event: Event; guest: Guest }>>(
    `/api/invitations/${token}/ticket`,
  );
  return data.data;
}

export function ticketPdfUrl(token: string): string {
  const base = import.meta.env.VITE_API_URL ?? '';
  return `${base}/api/invitations/${token}/ticket.pdf`;
}

/** G6 — add to calendar; returns a downloadable ICS URL. */
export function calendarUrl(token: string): string {
  const base = import.meta.env.VITE_API_URL ?? '';
  return `${base}/api/invitations/${token}/calendar.ics`;
}

/** G6 — public event page. */
export async function getPublicEvent(slug: string): Promise<{
  event: Event;
  rsvp_open: boolean;
  capacity_remaining: number | null;
}> {
  const { data } = await api.get<
    ApiEnvelope<{ event: Event; rsvp_open: boolean; capacity_remaining: number | null }>
  >(`/api/events/${slug}/public`);
  return data.data;
}

/** G7 — post-event feedback. */
export async function submitFeedback(
  token: string,
  payload: { rating: number; comment?: string | null; would_recommend?: boolean | null },
): Promise<Feedback> {
  await ensureCsrf();
  const { data } = await api.post<ApiEnvelope<Feedback>>(`/api/invitations/${token}/feedback`, payload);
  return data.data;
}

/** All invitations for the signed-in guest account (same sidebar). */
export async function listMyInvitations(): Promise<Guest[]> {
  const { data } = await api.get<ApiEnvelope<Guest[]>>('/api/guest/invitations');
  return data.data ?? [];
}

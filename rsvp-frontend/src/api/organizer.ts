import { api, ensureCsrf } from './client';
import type { ApiEnvelope, ListParams, PaginationMeta } from '@/types/api';
import type { CheckInResult, RsvpStatus } from '@/types/enums';
import type {
  Attendance,
  CheckIn,
  Event,
  EventSummary,
  Feedback,
  Guest,
  OrganizerDashboard,
  Rsvp,
  Template,
  TemplateBlock,
  Theme,
  Ticket,
} from '@/types/models';

export interface Paged<T> {
  items: T[];
  meta: PaginationMeta;
}

function paged<T>(envelope: ApiEnvelope<T[]>): Paged<T> {
  return { items: envelope.data ?? [], meta: envelope.meta ?? {} };
}

/* ── O1 dashboard ─────────────────────────────────────────────────── */

export async function fetchOrganizerDashboard(): Promise<OrganizerDashboard> {
  const { data } = await api.get<ApiEnvelope<OrganizerDashboard>>('/api/organizer/dashboard');
  return data.data;
}

/* ── O2 / O3 events ───────────────────────────────────────────────── */

export async function listEvents(params: ListParams = {}): Promise<Paged<Event>> {
  const { data } = await api.get<ApiEnvelope<Event[]>>('/api/organizer/events', { params });
  return paged(data);
}

export interface EventPayload {
  title: string;
  description?: string | null;
  category_id?: number | null;
  theme_id?: number | null;
  template_id?: number | null;
  venue_name?: string | null;
  venue_address?: string | null;
  starts_at: string;
  ends_at?: string | null;
  rsvp_deadline?: string | null;
  capacity?: number | null;
  visibility?: 'public' | 'private';
  status?: string;
}

export async function getEvent(id: number | string): Promise<Event> {
  const { data } = await api.get<ApiEnvelope<Event>>(`/api/organizer/events/${id}`);
  return data.data;
}

export async function createEvent(payload: EventPayload): Promise<Event> {
  await ensureCsrf();
  const { data } = await api.post<ApiEnvelope<Event>>('/api/organizer/events', payload);
  return data.data;
}

export async function updateEvent(id: number | string, payload: Partial<EventPayload>): Promise<Event> {
  await ensureCsrf();
  const { data } = await api.put<ApiEnvelope<Event>>(`/api/organizer/events/${id}`, payload);
  return data.data;
}

export async function deleteEvent(id: number | string): Promise<void> {
  await ensureCsrf();
  await api.delete(`/api/organizer/events/${id}`);
}

export async function publishEvent(id: number | string): Promise<Event> {
  await ensureCsrf();
  const { data } = await api.post<ApiEnvelope<Event>>(`/api/organizer/events/${id}/publish`);
  return data.data;
}

export async function duplicateEvent(id: number | string): Promise<Event> {
  await ensureCsrf();
  const { data } = await api.post<ApiEnvelope<Event>>(`/api/organizer/events/${id}/duplicate`);
  return data.data;
}

/* ── O4 / O5 / O6 themes + templates ──────────────────────────────── */

export async function listOrganizerThemes(): Promise<Theme[]> {
  const { data } = await api.get<ApiEnvelope<Theme[]>>('/api/organizer/themes');
  return data.data ?? [];
}

export async function saveOrganizerTheme(payload: {
  name?: string;
  theme_id?: number;
  event_id?: number;
  colors?: Record<string, string>;
  fonts?: Record<string, string>;
}): Promise<Theme> {
  await ensureCsrf();
  const { data } = await api.post<ApiEnvelope<Theme>>('/api/organizer/themes', payload);
  return data.data;
}

export async function listOrganizerTemplates(): Promise<Template[]> {
  const { data } = await api.get<ApiEnvelope<Template[]>>('/api/organizer/templates');
  return data.data ?? [];
}

export async function saveOrganizerTemplate(payload: {
  name?: string;
  template_id?: number;
  event_id?: number;
  theme_id?: number | null;
  blocks?: TemplateBlock[];
}): Promise<Template> {
  await ensureCsrf();
  const { data } = await api.post<ApiEnvelope<Template>>('/api/organizer/templates', payload);
  return data.data;
}

/* ── O7 guests ────────────────────────────────────────────────────── */

export async function listGuests(eventId: number | string, params: ListParams = {}): Promise<Paged<Guest>> {
  const { data } = await api.get<ApiEnvelope<Guest[]>>(`/api/organizer/events/${eventId}/guests`, { params });
  return paged(data);
}

export interface GuestPayload {
  name: string;
  email?: string | null;
  phone?: string | null;
  group_name?: string | null;
  plus_ones_allowed?: number;
}

export async function createGuest(eventId: number | string, payload: GuestPayload): Promise<Guest> {
  await ensureCsrf();
  const { data } = await api.post<ApiEnvelope<Guest>>(`/api/organizer/events/${eventId}/guests`, payload);
  return data.data;
}

export async function updateGuest(
  eventId: number | string,
  guestId: number,
  payload: Partial<GuestPayload>,
): Promise<Guest> {
  await ensureCsrf();
  const { data } = await api.put<ApiEnvelope<Guest>>(
    `/api/organizer/events/${eventId}/guests/${guestId}`,
    payload,
  );
  return data.data;
}

export async function deleteGuest(eventId: number | string, guestId: number): Promise<void> {
  await ensureCsrf();
  await api.delete(`/api/organizer/events/${eventId}/guests/${guestId}`);
}

/** O7 export — triggers a browser download of the CSV. */
export function guestExportUrl(eventId: number | string): string {
  const base = import.meta.env.VITE_API_URL ?? '';
  return `${base}/api/organizer/events/${eventId}/guests/export`;
}

/* ── O8 CSV import ────────────────────────────────────────────────── */

export interface ImportPreview {
  headers: string[];
  preview: Array<Record<string, unknown>>;
  total_rows: number;
  steps: string[];
}

export interface ImportResult {
  batch_id: string;
  imported: number;
  skipped: number;
  guests: Guest[];
}

export async function importGuests(
  eventId: number | string,
  file: File,
  options: { dryRun?: boolean } = {},
): Promise<ImportPreview | ImportResult> {
  await ensureCsrf();
  const body = new FormData();
  body.append('file', file);
  if (options.dryRun) body.append('step', 'preview');

  const { data } = await api.post<ApiEnvelope<ImportPreview | ImportResult>>(
    `/api/organizer/events/${eventId}/guests/import`,
    body,
    { headers: { 'Content-Type': 'multipart/form-data' } },
  );
  return data.data;
}

/* ── O9 invitations ───────────────────────────────────────────────── */

export interface SendInvitationsResult {
  sent: number;
  invitations: Array<{ guest_id: number; name: string; email: string | null; token: string; url: string }>;
}

export async function sendInvitations(
  eventId: number | string,
  options: { all?: boolean; guestIds?: number[] } = {},
): Promise<SendInvitationsResult> {
  await ensureCsrf();
  const { data } = await api.post<ApiEnvelope<SendInvitationsResult>>(
    `/api/organizer/events/${eventId}/invitations/send`,
    { all: options.all ?? false, guest_ids: options.guestIds ?? [] },
  );
  return data.data;
}

export interface ShareResult {
  event_id: number;
  title: string;
  public_url: string;
  rsvp_deadline: string | null;
  guests_total: number;
  guests_invited: number;
}

export async function shareInvitations(eventId: number | string): Promise<ShareResult> {
  await ensureCsrf();
  const { data } = await api.post<ApiEnvelope<ShareResult>>(
    `/api/organizer/events/${eventId}/invitations/share`,
  );
  return data.data;
}

/* ── O10 RSVP tracking ────────────────────────────────────────────── */

export async function listRsvps(eventId: number | string, params: ListParams = {}): Promise<Paged<Rsvp>> {
  const { data } = await api.get<ApiEnvelope<Rsvp[]>>(`/api/organizer/events/${eventId}/rsvps`, { params });
  return paged(data);
}

export async function updateRsvp(
  eventId: number | string,
  rsvpId: number,
  payload: { status?: RsvpStatus; guest_count?: number },
): Promise<Rsvp> {
  await ensureCsrf();
  const { data } = await api.patch<ApiEnvelope<Rsvp>>(
    `/api/organizer/events/${eventId}/rsvps/${rsvpId}`,
    payload,
  );
  return data.data;
}

export async function remindRsvps(eventId: number | string): Promise<{ reminded: number }> {
  await ensureCsrf();
  const { data } = await api.post<ApiEnvelope<{ reminded: number }>>(
    `/api/organizer/events/${eventId}/rsvps/remind`,
  );
  return data.data;
}

/* ── O11 check-in ─────────────────────────────────────────────────── */

export interface CheckInResponse {
  check_in: CheckIn;
  guest?: string;
  attendance: Attendance;
}

export interface CheckInCounter {
  attendance: Attendance;
  recent: CheckIn[];
}

export async function checkIn(
  eventId: number | string,
  ticketCode: string,
  deviceInfo?: string,
): Promise<CheckInResponse> {
  await ensureCsrf();
  const { data } = await api.post<ApiEnvelope<CheckInResponse>>(
    `/api/organizer/events/${eventId}/check-in`,
    { ticket_code: ticketCode, device_info: deviceInfo },
  );
  return data.data;
}

export async function fetchCheckInCounter(eventId: number | string): Promise<CheckInCounter> {
  const { data } = await api.get<ApiEnvelope<CheckInCounter>>(`/api/organizer/events/${eventId}/check-in`);
  return data.data;
}

export async function undoCheckIn(eventId: number | string, checkInId: number): Promise<{ attendance: Attendance }> {
  await ensureCsrf();
  const { data } = await api.delete<ApiEnvelope<{ attendance: Attendance }>>(
    `/api/organizer/events/${eventId}/check-in/${checkInId}`,
  );
  return data.data;
}

export function checkInResultLabel(result: CheckInResult): string {
  return result === 'success' ? 'Checked in' : result === 'duplicate' ? 'Already checked in' : 'Invalid ticket';
}

/* ── O12 reports + feedback ───────────────────────────────────────── */

export interface EventReport {
  summary: EventSummary;
  event: Event;
}

export async function fetchEventReport(eventId: number | string): Promise<EventReport> {
  const { data } = await api.get<ApiEnvelope<EventReport>>(`/api/organizer/events/${eventId}/reports`);
  return data.data;
}

export async function listEventFeedback(
  eventId: number | string,
  params: ListParams = {},
): Promise<Paged<Feedback>> {
  const { data } = await api.get<ApiEnvelope<Feedback[]>>(`/api/organizer/events/${eventId}/feedback`, { params });
  return paged(data);
}

export type { Ticket };

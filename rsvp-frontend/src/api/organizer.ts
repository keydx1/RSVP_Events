import { api, ensureCsrf } from './client';
import type { ApiEnvelope, ListParams, PaginationMeta } from '@/types/api';
import type { CheckInResult, RsvpStatus } from '@/types/enums';
import type {
  Announcement,
  Attendance,
  AttendanceOverview,
  InvitationElement,
  CheckIn,
  Event,
  EventSummary,
  Feedback,
  Guest,
  InvitationDesign,
  OrganizerDashboard,
  Rsvp,
  RsvpSummary,
  SeatingState,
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

/* ── A12 announcements (organizer header bell) ────────────────────── */

/** Active admin broadcasts addressed to everyone or to organizers. */
export async function listOrganizerAnnouncements(): Promise<Announcement[]> {
  const { data } = await api.get<ApiEnvelope<Announcement[]>>('/api/organizer/announcements');
  return data.data ?? [];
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
  plus_ones_enabled?: boolean;
  max_companions?: number;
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

export interface BannerPayload {
  image?: File | null;
  remove_image?: boolean;
  title?: string;
  subtitle?: string;
  font?: string;
  align?: 'left' | 'center' | 'right';
  colors?: Record<string, string>;
  focus_x?: number;
  focus_y?: number;
  zoom?: number;
  height?: number;
  overlay?: number;
  show_overlay?: boolean;
  elements?: InvitationElement[];
}

/** Uploads/replaces the banner image and saves its copy + styling in one write. */
export async function saveEventBanner(
  id: number | string,
  payload: BannerPayload,
): Promise<Event> {
  await ensureCsrf();
  const body = new FormData();

  if (payload.image) body.append('image', payload.image);
  if (payload.remove_image) body.append('remove_image', '1');
  if (payload.title !== undefined) body.append('title', payload.title);
  if (payload.subtitle !== undefined) body.append('subtitle', payload.subtitle);
  if (payload.font !== undefined) body.append('font', payload.font);
  if (payload.align !== undefined) body.append('align', payload.align);
  if (payload.focus_x !== undefined) body.append('focus_x', String(payload.focus_x));
  if (payload.focus_y !== undefined) body.append('focus_y', String(payload.focus_y));
  if (payload.zoom !== undefined) body.append('zoom', String(payload.zoom));
  if (payload.height !== undefined) body.append('height', String(payload.height));
  if (payload.overlay !== undefined) body.append('overlay', String(payload.overlay));
  if (payload.show_overlay !== undefined) body.append('show_overlay', payload.show_overlay ? '1' : '0');

  for (const [key, value] of Object.entries(payload.colors ?? {})) {
    body.append(`colors[${key}]`, value);
  }

  // Laravel parses bracket notation into the nested array the controller
  // validates, so the freeform layer travels with the same multipart write.
  (payload.elements ?? []).forEach((element, index) => {
    for (const [key, value] of Object.entries(element)) {
      if (value === undefined || value === null) continue;
      body.append(
        `elements[${index}][${key}]`,
        typeof value === 'boolean' ? (value ? '1' : '0') : String(value),
      );
    }
  });

  const { data } = await api.post<ApiEnvelope<Event>>(
    `/api/organizer/events/${id}/banner`,
    body,
    { headers: { 'Content-Type': 'multipart/form-data' } },
  );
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

export interface OrganizerTemplatePayload {
  name?: string;
  template_id?: number;
  event_id?: number;
  theme_id?: number | null;
  blocks?: TemplateBlock[];
  design?: InvitationDesign | null;
}

export async function saveOrganizerTemplate(payload: OrganizerTemplatePayload): Promise<Template> {
  await ensureCsrf();
  const { data } = await api.post<ApiEnvelope<Template>>('/api/organizer/templates', payload);
  return data.data;
}

/** Saves edits back onto one of the organizer's own templates. */
export async function updateOrganizerTemplate(
  id: number,
  payload: Omit<OrganizerTemplatePayload, 'template_id' | 'event_id'>,
): Promise<Template> {
  await ensureCsrf();
  const { data } = await api.put<ApiEnvelope<Template>>(`/api/organizer/templates/${id}`, payload);
  return data.data;
}

export async function deleteOrganizerTemplate(id: number): Promise<void> {
  await ensureCsrf();
  await api.delete(`/api/organizer/templates/${id}`);
}

export interface TemplatePhotoUpload {
  path: string;
  url: string;
  width: number | null;
  height: number | null;
}

/** Uploads one invitation photo and returns the path the design should keep. */
export async function uploadTemplatePhoto(file: File): Promise<TemplatePhotoUpload> {
  await ensureCsrf();
  const body = new FormData();
  body.append('photo', file);

  const { data } = await api.post<ApiEnvelope<TemplatePhotoUpload>>(
    '/api/organizer/templates/photo',
    body,
    { headers: { 'Content-Type': 'multipart/form-data' } },
  );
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

export interface CompanionPayload {
  name: string;
  email?: string | null;
  phone?: string | null;
  dietary_restrictions?: string | null;
}

/** Add a named plus-one to a guest's party (organizer side). */
export async function addGuestCompanion(
  eventId: number | string,
  guestId: number,
  payload: CompanionPayload,
): Promise<Guest> {
  await ensureCsrf();
  const { data } = await api.post<ApiEnvelope<Guest>>(
    `/api/organizer/events/${eventId}/guests/${guestId}/companions`,
    payload,
  );
  return data.data;
}

export async function updateGuestCompanion(
  eventId: number | string,
  companionId: number,
  payload: Partial<CompanionPayload>,
): Promise<Guest> {
  await ensureCsrf();
  const { data } = await api.put<ApiEnvelope<Guest>>(
    `/api/organizer/events/${eventId}/companions/${companionId}`,
    payload,
  );
  return data.data;
}

export async function deleteGuestCompanion(
  eventId: number | string,
  companionId: number,
): Promise<void> {
  await ensureCsrf();
  await api.delete(`/api/organizer/events/${eventId}/companions/${companionId}`);
}

/** O7 export — triggers a browser download of the CSV. */
export function guestExportUrl(eventId: number | string): string {
  const base = import.meta.env.VITE_API_URL ?? '';
  return `${base}/api/organizer/events/${eventId}/guests/export`;
}

/* ── Seating arrangements ─────────────────────────────────────────── */

export async function fetchSeating(eventId: number | string): Promise<SeatingState> {
  const { data } = await api.get<ApiEnvelope<SeatingState>>(`/api/organizer/events/${eventId}/seating`);
  return data.data;
}

export interface SeatingTablePayload {
  number?: string | null;
  name: string;
  capacity: number;
  notes?: string | null;
  shape?: 'round' | 'rectangular' | 'individual';
}

/** Every mutation responds with the full seating state so one update redraws the screen. */
export async function createSeatingTable(
  eventId: number | string,
  payload: SeatingTablePayload,
): Promise<SeatingState> {
  await ensureCsrf();
  const { data } = await api.post<ApiEnvelope<SeatingState>>(
    `/api/organizer/events/${eventId}/seating/tables`,
    payload,
  );
  return data.data;
}

export async function updateSeatingTable(
  eventId: number | string,
  tableId: number,
  payload: Partial<SeatingTablePayload>,
): Promise<SeatingState> {
  await ensureCsrf();
  const { data } = await api.put<ApiEnvelope<SeatingState>>(
    `/api/organizer/events/${eventId}/seating/tables/${tableId}`,
    payload,
  );
  return data.data;
}

export async function deleteSeatingTable(
  eventId: number | string,
  tableId: number,
): Promise<SeatingState> {
  await ensureCsrf();
  const { data } = await api.delete<ApiEnvelope<SeatingState>>(
    `/api/organizer/events/${eventId}/seating/tables/${tableId}`,
  );
  return data.data;
}

export async function assignSeat(
  eventId: number | string,
  payload: { guest_id: number; seating_table_id: number; seat_number?: number | null },
): Promise<SeatingState> {
  await ensureCsrf();
  const { data } = await api.post<ApiEnvelope<SeatingState>>(
    `/api/organizer/events/${eventId}/seating/assignments`,
    payload,
  );
  return data.data;
}

export async function removeSeat(
  eventId: number | string,
  guestId: number,
): Promise<SeatingState> {
  await ensureCsrf();
  const { data } = await api.delete<ApiEnvelope<SeatingState>>(
    `/api/organizer/events/${eventId}/seating/assignments/${guestId}`,
  );
  return data.data;
}

export async function autoAssignSeating(eventId: number | string): Promise<SeatingState> {
  await ensureCsrf();
  const { data } = await api.post<ApiEnvelope<SeatingState>>(
    `/api/organizer/events/${eventId}/seating/auto-assign`,
  );
  return data.data;
}

/** O7 export — printable seating sheet (CSV). */
export function seatingExportUrl(eventId: number | string): string {
  const base = import.meta.env.VITE_API_URL ?? '';
  return `${base}/api/organizer/events/${eventId}/seating/export`;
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
  /** True when more links exist than this response carries. */
  truncated?: boolean;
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
  slug: string;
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
  payload: { status?: RsvpStatus; guest_count?: number; decline_reason?: string | null },
): Promise<Rsvp> {
  await ensureCsrf();
  const { data } = await api.patch<ApiEnvelope<Rsvp>>(
    `/api/organizer/events/${eventId}/rsvps/${rsvpId}`,
    payload,
  );
  return data.data;
}

export async function getRsvpSummary(eventId: number | string): Promise<RsvpSummary> {
  const { data } = await api.get<ApiEnvelope<RsvpSummary>>(
    `/api/organizer/events/${eventId}/rsvps/summary`,
  );
  return data.data;
}

/** Guests who have not answered yet — no RSVP row, or one still pending. */
export async function listNoResponseGuests(
  eventId: number | string,
  params: ListParams = {},
): Promise<Paged<Guest>> {
  const { data } = await api.get<ApiEnvelope<Guest[]>>(
    `/api/organizer/events/${eventId}/rsvps/no-response`,
    { params },
  );
  return paged(data);
}

/** Attendance confirmations submitted through the event's generated links. */
export async function fetchAttendanceResponses(
  eventId: number | string,
): Promise<AttendanceOverview> {
  const { data } = await api.get<ApiEnvelope<AttendanceOverview>>(
    `/api/organizer/events/${eventId}/attendance`,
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

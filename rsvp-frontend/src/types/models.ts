import type {
  AnnouncementAudience,
  AttendanceStatus,
  CheckInResult,
  EventStatus,
  PermissionName,
  RoleName,
  RsvpStatus,
  TemplateScope,
  UserStatus,
} from './enums';

export interface Role {
  id: number;
  name: RoleName;
  description: string | null;
  permissions: PermissionName[];
  users_count: number;
  is_protected: boolean;
}

export interface User {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  avatar_path: string | null;
  status: UserStatus;
  /** End of the paid organizer month; set only for subscription organizers. */
  organizer_until?: string | null;
  role_id: number | null;
  role: Role | null;
  email_verified_at: string | null;
  last_login_at: string | null;
  created_at: string | null;
}

export interface EventCategory {
  id: number;
  name: string;
  slug: string;
  color: string;
  icon: string | null;
  sort_order: number;
  is_active: boolean;
  events_count?: number;
  created_at: string | null;
}

export interface ThemeColors {
  primary?: string;
  accent?: string;
  bg?: string;
  ink?: string;
}

export interface Theme {
  id: number;
  name: string;
  slug: string;
  scope: TemplateScope;
  owner_id: number | null;
  colors: ThemeColors | null;
  fonts: Record<string, string> | null;
  preview_path: string | null;
  is_active: boolean;
  templates_count?: number;
  created_at: string | null;
}

export interface TemplateBlock {
  type: string;
  title?: string | null;
  subtitle?: string | null;
  body?: string | null;
}

export interface InvitationPalette {
  bg: string;
  ink: string;
  muted: string;
  primary: string;
  accent: string;
}

/**
 * Typography voices offered by the invitation designer (§ fonts). Values
 * `display` and `sans` are kept for designs saved before pairings existed.
 */
export type InvitationFont =
  | 'display'
  | 'sans'
  | 'elegant-serif'
  | 'modern-sans'
  | 'script'
  | 'handwritten'
  | 'classic-wedding'
  | 'minimalist'
  | 'luxury-editorial'
  | 'romantic'
  | 'vintage'
  | 'modern-elegant'
  | 'slab-serif'
  | 'monospace'
  | 'condensed-sans'
  | 'poster-display'
  | 'geometric-sans'
  | 'classic-sans'
  | 'traditional-serif'
  | 'blackletter'
  | 'book-antiqua'
  | 'century-schoolbook'
  | 'cambria-serif'
  | 'constantia-serif'
  | 'perpetua-serif'
  | 'charter-serif'
  | 'iowan-serif'
  | 'hoefler-serif'
  | 'bookman-serif';

export type InvitationOrientation = 'portrait' | 'landscape';

/**
 * One freeform element in the drag-and-drop designer. Geometry is stored in
 * percentages of the canvas, so a design looks identical in the portrait and
 * landscape frames and at every screen size.
 */
export interface InvitationElement {
  id: string;
  type: 'text' | 'image' | 'shape' | 'sticker';
  x: number;
  y: number;
  w: number;
  h: number;
  rotation?: number;
  opacity?: number;
  locked?: boolean;
  z?: number;
  text?: string;
  font?: InvitationFont;
  font_size?: number;
  color?: string;
  align?: 'left' | 'center' | 'right';
  weight?: 'normal' | 'bold';
  italic?: boolean;
  underline?: boolean;
  letter_spacing?: number;
  /** Storage path for an uploaded image element. */
  src?: string;
  /** Derived server-side; never trust a client-supplied URL. */
  url?: string;
  radius?: number;
  border_width?: number;
  /** How an image element fills its box: cover crops, fill stretches. */
  image_fit?: 'cover' | 'contain' | 'fill';
  shape?: 'rectangle' | 'circle' | 'line' | 'frame';
  sticker?: string;
  fill?: string;
}

/** Banner customisation stored on the event and shown above the invitation. */
export interface BannerConfig {
  path?: string;
  url?: string;
  title?: string;
  subtitle?: string;
  font?: InvitationFont;
  align?: 'left' | 'center' | 'right';
  colors?: { bg?: string; ink?: string; primary?: string; accent?: string };
  focus_x?: number;
  focus_y?: number;
  zoom?: number;
  height?: number;
  overlay?: number;
  show_overlay?: boolean;
  /** Freeform text, sticker and shape layers drawn above the banner image. */
  elements?: InvitationElement[];
}

export interface RsvpCompanion {
  id: number;
  guest_id: number;
  name: string;
  email: string | null;
  phone: string | null;
  dietary_restrictions: string | null;
  created_at: string | null;
}

/** An uploaded invitation photo plus how it is framed inside the template. */
export interface InvitationPhoto {
  /** Storage path, e.g. `templates/12/photo.jpg`. */
  path: string;
  /** URL the browser loads; `/api/media/{path}` by default. */
  url: string;
  fit: 'cover' | 'contain';
  /** Focal point in percent, 0–100. */
  position_x: number;
  position_y: number;
  /** 1 = unzoomed, up to 3 = zoomed in. */
  zoom: number;
  /** 0–1 photo transparency; absent means fully opaque. */
  opacity?: number;
}

/** Copy blocks of the invitation that the organizer can click on the canvas. */
export type InvitationTextField =
  | 'subtitle'
  | 'headline'
  | 'meta'
  | 'message'
  | 'footer'
  | 'deadline';

/**
 * Where a copy block sits after the organizer drags it, plus the picture-style
 * stretch multipliers applied from the resize handles.
 */
export interface InvitationTextOffset {
  x: number;
  y: number;
  scale_x?: number;
  scale_y?: number;
}

/** The structured design saved by the organizer's invitation designer. */
export interface InvitationDesign {
  preset: string;
  headline: string;
  subtitle: string;
  message: string;
  footer: string;
  palette: InvitationPalette;
  font: InvitationFont;
  align: 'center' | 'left';
  ornament: 'frame' | 'band' | 'dots' | 'line' | 'none';
  /** Older saved designs have no orientation; they render as portrait. */
  orientation?: InvitationOrientation;
  photo?: InvitationPhoto | null;
  /** Freeform drag-and-drop layer drawn above the base design. */
  elements?: InvitationElement[];
  /**
   * Where the organizer dragged the invitation's own copy, in cqw units so it
   * scales with the canvas. Absent means the original layout position.
   */
  text_offsets?: Partial<Record<InvitationTextField, InvitationTextOffset>>;
  /** Drag/stretch applied to the main uploaded photo, in cqw units. */
  photo_adjust?: InvitationTextOffset | null;
  /** Use the uploaded photo as a full-bleed background instead of a block. */
  photo_as_background?: boolean;
  /** True when the organizer removed the invitation's background fill. */
  background_removed?: boolean;
  /** Built-in copy blocks the organizer deleted from this design. */
  hidden_text_fields?: InvitationTextField[];
  /**
   * Text typed over the event-derived lines (date & venue, RSVP deadline).
   * Empty or absent falls back to the event's own details.
   */
  text_overrides?: Partial<Record<InvitationTextField, string>>;
}

export interface Template {
  id: number;
  name: string;
  slug: string;
  scope: TemplateScope;
  owner_id: number | null;
  theme_id: number | null;
  theme?: Theme | null;
  blocks: TemplateBlock[];
  design?: InvitationDesign | null;
  orientation?: InvitationOrientation;
  photo_path?: string | null;
  thumbnail_path: string | null;
  is_active: boolean;
  created_at: string | null;
}

export interface Event {
  id: number;
  organizer_id: number;
  category_id: number | null;
  theme_id: number | null;
  template_id: number | null;
  title: string;
  slug: string;
  description: string | null;
  banner_path: string | null;
  banner?: BannerConfig | null;
  banner_url?: string | null;
  plus_ones_enabled: boolean;
  max_companions: number;
  venue_name: string | null;
  venue_address: string | null;
  starts_at: string | null;
  ends_at: string | null;
  rsvp_deadline: string | null;
  capacity: number | null;
  visibility: 'public' | 'private';
  status: EventStatus;
  settings: Record<string, unknown>;
  rsvp_open: boolean;
  is_over: boolean;
  organizer?: User;
  category?: EventCategory | null;
  theme?: Theme | null;
  template?: Template | null;
  guests_count?: number;
  rsvps_count?: number;
  confirmed_count?: number;
  checked_in_count?: number;
  created_at: string | null;
}

export interface Guest {
  id: number;
  event_id: number;
  /** Automatic per-event number, e.g. "G-001". */
  guest_number: string | null;
  name: string;
  email: string | null;
  phone: string | null;
  group_name: string | null;
  plus_ones_allowed: number;
  invitation_token: string;
  invitation_url: string;
  invited_at: string | null;
  import_batch_id: string | null;
  /** Effective plus-one allowance for this invitation. */
  companion_limit?: number;
  companions?: RsvpCompanion[];
  rsvp?: Rsvp | null;
  /** Loaded on the guest-account invitation list. */
  event?: Event;
  created_at: string | null;
}

export interface Ticket {
  id: number;
  event_id: number;
  rsvp_id: number;
  ticket_code: string;
  qr_payload: string | null;
  qr_image?: string;
  issued_at: string | null;
  checked_in_at: string | null;
  is_checked_in: boolean;
  guest?: Guest;
  event?: Event;
  created_at: string | null;
}

export interface Rsvp {
  id: number;
  event_id: number;
  guest_id: number;
  status: RsvpStatus;
  guest_count: number;
  dietary_restrictions: string | null;
  message: string | null;
  /** Why the guest cannot attend; only set for `declined` responses. */
  decline_reason: string | null;
  responded_at: string | null;
  guest?: Guest;
  companions?: RsvpCompanion[];
  ticket?: Ticket | null;
  created_at: string | null;
}

/** One attendance confirmation submitted from a generated link. */
export interface AttendanceResponse {
  id: number;
  event_id: number;
  /** Set when the visitor opened a personal invitation token link. */
  guest_id: number | null;
  /** The edited template the link displayed when the response was sent. */
  template_id: number | null;
  attendee_name: string;
  status: AttendanceStatus;
  /** Optional head-count from the link's attendance form; 0 means alone. */
  companion_count: number;
  reason: string | null;
  submitted_at: string | null;
  guest?: Pick<Guest, 'id' | 'name' | 'guest_number'> | null;
  created_at: string | null;
}

export interface AttendanceSummary {
  total: number;
  attending: number;
  not_attending: number;
  last_submitted_at: string | null;
}

export interface AttendanceOverview {
  summary: AttendanceSummary;
  attending: AttendanceResponse[];
  not_attending: AttendanceResponse[];
}

export interface RsvpSummary {
  invited: number;
  attending: number;
  not_attending: number;
  maybe: number;
  pending: number;
  responding: number;
  no_response: number;
  attending_seats: number;
  not_attending_seats: number;
  response_rate: number;
  last_response_at: string | null;
}

export interface CheckIn {
  id: number;
  event_id: number;
  ticket_id: number | null;
  guest_id: number | null;
  guest_name?: string;
  result: CheckInResult;
  device_info: string | null;
  scanned_at: string | null;
  created_at: string | null;
}

export interface Attendance {
  checked_in: number;
  expected: number;
  duplicates: number;
}

export interface Feedback {
  id: number;
  event_id: number;
  guest_id: number | null;
  guest_name?: string;
  rating: number;
  comment: string | null;
  would_recommend: boolean | null;
  submitted_at: string | null;
  created_at: string | null;
}

export interface Announcement {
  id: number;
  title: string;
  body: string;
  audience: AnnouncementAudience;
  channels: string[];
  published_at: string | null;
  expires_at: string | null;
  author?: User;
  created_at: string | null;
}

export interface AuditLog {
  id: number;
  user_id: number | null;
  user_name?: string;
  action: string;
  entity_type: string | null;
  entity_id: number | null;
  old_values: Record<string, unknown> | null;
  new_values: Record<string, unknown> | null;
  ip_address: string | null;
  user_agent: string | null;
  created_at: string | null;
}

export interface SystemSetting {
  id: number;
  key: string;
  value: string | null;
  typed_value: string | number | boolean | null;
  group: string;
  type: 'string' | 'number' | 'boolean' | 'json';
  updated_at: string | null;
}

/* ── Seating arrangements ─────────────────────────────────────────── */

export type SeatStatus = 'available' | 'occupied' | 'reserved';

export interface SeatingPerson {
  kind: 'guest' | 'companion';
  guest_id: number;
  companion_id: number | null;
  guest_number: string | null;
  name: string;
  seat_number: number;
  status: Exclude<SeatStatus, 'available'>;
  rsvp_status: RsvpStatus | null;
}

export interface SeatingSeat {
  seat_number: number;
  status: SeatStatus;
}

export interface SeatingAssignment {
  id: number;
  guest_id: number;
  guest_number: string | null;
  guest_name: string;
  seat_number: number;
  /** Seats this guest's party occupies (companions included). */
  seats: number;
  companions: number;
  companion_names?: string[];
  rsvp_status: RsvpStatus | null;
  /** occupied for confirmed parties, reserved for unconfirmed ones. */
  status: Exclude<SeatStatus, 'available'>;
  people?: SeatingPerson[];
}

export type SeatingTableShape = 'round' | 'rectangular' | 'individual';

export interface SeatingTable {
  id: number;
  /** Table number, kept separate from the table name. */
  number: string | null;
  name: string;
  capacity: number;
  shape: SeatingTableShape;
  notes: string | null;
  sort_order: number;
  occupied_seats: number;
  reserved_seats?: number;
  available_seats: number;
  is_full: boolean;
  assignments: SeatingAssignment[];
  people?: SeatingPerson[];
  seats?: SeatingSeat[];
}

export interface SeatingGuest {
  id: number;
  guest_number: string | null;
  name: string;
  email: string | null;
  group_name: string | null;
  rsvp_status: RsvpStatus | null;
  party_size: number;
  companions: number;
  companion_names?: string[];
}

export interface SeatingOverview {
  total_tables: number;
  total_capacity: number;
  occupied_seats: number;
  available_seats: number;
  assigned_guests: number;
  unassigned_guests: number;
  fully_occupied_tables: number;
  /** Occupied seats ÷ total capacity × 100, rounded to one decimal. */
  utilization: number;
}

export interface SeatingState {
  tables: SeatingTable[];
  unassigned_guests: SeatingGuest[];
  overview: SeatingOverview;
}

/** Guest portal permissions — describe what data each guest feature has (§4.3). */
export interface GuestPermissions {
  invitation: boolean;
  rsvp_form: boolean;
  confirmation: boolean;
  manage_rsvp: boolean;
  ticket: boolean;
  details: boolean;
  feedback: boolean;
  rsvp_open: boolean;
  event_over: boolean;
}

export interface GuestSeating {
  table_id: number;
  table_name: string | null;
  seat_number: number;
  /** One entry per companion, with the seat reserved for them. */
  seats: Array<{ name: string; seat_number: number }>;
}

export interface InvitationBundle {
  guest: Guest;
  event: Event;
  theme: Theme | null;
  template: Template | null;
  rsvp: Rsvp | null;
  permissions: GuestPermissions;
  /** Present once the organizer has seated this guest's party. */
  seating?: GuestSeating | null;
}

export interface AdminOverview {
  totals: Record<string, number>;
  rsvp_by_status: Record<string, number>;
  events_by_category: Record<string, number>;
  events_by_month: Record<string, number>;
  top_events: Array<{ id: number; title: string; status: EventStatus; rsvps_count: number }>;
  feedback: { average_rating: number; responses: number };
}

export interface OrganizerTotals {
  events: number;
  published: number;
  drafts: number;
  guests: number;
  rsvps: number;
  confirmed: number;
  declined: number;
  pending: number;
  tickets: number;
  checked_in: number;
}

export interface OrganizerDashboard {
  totals: OrganizerTotals;
  upcoming_events: Event[];
  rsvp_trend: Record<string, number>;
  response_rate: number;
}

export interface EventSummary {
  event: { id: number; title: string; status: EventStatus; capacity: number | null };
  guests: { invited: number; invited_sent: number };
  rsvps: {
    total: number;
    confirmed: number;
    declined: number;
    maybe: number;
    pending: number;
    expected_attendees: number;
  };
  attendance: { tickets_issued: number; checked_in: number; duplicate_scans: number };
  feedback: { responses: number; average_rating: number; would_recommend: number };
  attendance_rate: number;
  rsvp_rate: number;
}

import type {
  AnnouncementAudience,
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

export interface Template {
  id: number;
  name: string;
  slug: string;
  scope: TemplateScope;
  owner_id: number | null;
  theme_id: number | null;
  theme?: Theme | null;
  blocks: TemplateBlock[];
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
  name: string;
  email: string | null;
  phone: string | null;
  group_name: string | null;
  plus_ones_allowed: number;
  invitation_token: string;
  invitation_url: string;
  invited_at: string | null;
  import_batch_id: string | null;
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
  responded_at: string | null;
  guest?: Guest;
  ticket?: Ticket | null;
  created_at: string | null;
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

/** Guest portal permissions — drives the sidebar's enable/disable rules (§4.3). */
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

export interface InvitationBundle {
  guest: Guest;
  event: Event;
  theme: Theme | null;
  template: Template | null;
  rsvp: Rsvp | null;
  permissions: GuestPermissions;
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

export const ROLE_NAMES = ['admin', 'organizer', 'guest'] as const;
export type RoleName = (typeof ROLE_NAMES)[number];

export const EVENT_STATUSES = ['draft', 'published', 'cancelled', 'completed'] as const;
export type EventStatus = (typeof EVENT_STATUSES)[number];

export const RSVP_STATUSES = ['pending', 'confirmed', 'declined', 'maybe'] as const;
export type RsvpStatus = (typeof RSVP_STATUSES)[number];

/** Attendance confirmations collected from a generated invitation link. */
export const ATTENDANCE_STATUSES = ['attending', 'not_attending'] as const;
export type AttendanceStatus = (typeof ATTENDANCE_STATUSES)[number];

export const CHECK_IN_RESULTS = ['success', 'duplicate', 'invalid'] as const;
export type CheckInResult = (typeof CHECK_IN_RESULTS)[number];

export const TEMPLATE_SCOPES = ['global', 'organizer'] as const;
export type TemplateScope = (typeof TEMPLATE_SCOPES)[number];

export const USER_STATUSES = ['active', 'suspended'] as const;
export type UserStatus = (typeof USER_STATUSES)[number];

export const ANNOUNCEMENT_AUDIENCES = ['all', 'admin', 'organizer', 'guest'] as const;
export type AnnouncementAudience = (typeof ANNOUNCEMENT_AUDIENCES)[number];

/**
 * Fixed permission catalog — mirror of `App\Enums\PermissionName`.
 * Roles hold permissions; a user inherits the permissions of their role.
 */
export const PERMISSION_NAMES = [
  'dashboard.view',
  'users.view',
  'users.manage',
  'roles.view',
  'roles.manage',
  'events.view',
  'events.manage',
  'categories.manage',
  'themes.manage',
  'templates.manage',
  'reports.view',
  'audit.view',
  'settings.manage',
  'announcements.manage',
  'organizer.applications.manage',
  'organizer.dashboard.view',
  'organizer.events.view',
  'organizer.events.manage',
  'organizer.guests.manage',
  'organizer.invitations.send',
  'organizer.rsvps.manage',
  'organizer.checkin.manage',
  'organizer.reports.view',
  'organizer.feedback.view',
  'organizer.library.manage',
  'guest.invitations.view',
  'guest.rsvp.respond',
  'guest.ticket.view',
  'guest.feedback.submit',
] as const;
export type PermissionName = (typeof PERMISSION_NAMES)[number];

export interface PermissionOption {
  name: PermissionName;
  label: string;
  group: string;
}

/** Presentation labels. Kept next to the enums so they never drift apart. */
export const ROLE_LABELS: Record<RoleName, string> = {
  admin: 'Administrator',
  organizer: 'Organizer',
  guest: 'Guest',
};

export const RSVP_STATUS_LABELS: Record<RsvpStatus, string> = {
  pending: 'Pending',
  confirmed: 'Confirmed',
  declined: 'Declined',
  maybe: 'Maybe',
};

/** Guest-facing attendance wording for the RSVP dashboard and confirmation. */
export const RSVP_ATTENDANCE_LABELS: Record<RsvpStatus, string> = {
  pending: 'No response',
  confirmed: 'Attending',
  declined: 'Not attending',
  maybe: 'Maybe',
};

export const ATTENDANCE_STATUS_LABELS: Record<AttendanceStatus, string> = {
  attending: 'Attending',
  not_attending: 'Not attending',
};

export const ATTENDANCE_STATUS_TONE: Record<AttendanceStatus, 'success' | 'danger'> = {
  attending: 'success',
  not_attending: 'danger',
};

export const EVENT_STATUS_LABELS: Record<EventStatus, string> = {
  draft: 'Draft',
  published: 'Published',
  cancelled: 'Cancelled',
  completed: 'Completed',
};

export const CHECK_IN_RESULT_LABELS: Record<CheckInResult, string> = {
  success: 'Checked in',
  duplicate: 'Already checked in',
  invalid: 'Invalid ticket',
};

/** Badge tone per status — colour is always paired with the label text. */
export const RSVP_STATUS_TONE: Record<RsvpStatus, 'success' | 'danger' | 'info' | 'neutral'> = {
  confirmed: 'success',
  declined: 'danger',
  maybe: 'info',
  pending: 'neutral',
};

export const EVENT_STATUS_TONE: Record<EventStatus, 'success' | 'danger' | 'info' | 'neutral'> = {
  published: 'success',
  cancelled: 'danger',
  completed: 'info',
  draft: 'neutral',
};

export const APP_NAME = 'RSVP Event';

/** The localStorage key the no-FOUC guard in index.html reads (§3.4). */
export const THEME_STORAGE_KEY = 'ds-theme';

export const DEFAULT_PAGE_SIZE = 20;

export const NAV_BREAKPOINT_PX = 1024;

/** The seven guest features, in sidebar order (§4.3). */
export const GUEST_FEATURE_COUNT = 7;

export const QUERY_KEYS = {
  me: ['me'] as const,
  adminDashboard: ['admin', 'dashboard'] as const,
  adminUsers: (params?: unknown) => ['admin', 'users', params] as const,
  adminRoles: ['admin', 'roles'] as const,
  adminRoleMatrix: ['admin', 'roles', 'matrix'] as const,
  adminEvents: (params?: unknown) => ['admin', 'events', params] as const,
  adminCategories: (params?: unknown) => ['admin', 'categories', params] as const,
  adminThemes: (params?: unknown) => ['admin', 'themes', params] as const,
  adminTemplates: (params?: unknown) => ['admin', 'templates', params] as const,
  adminReports: ['admin', 'reports'] as const,
  adminAuditLogs: (params?: unknown) => ['admin', 'audit-logs', params] as const,
  adminSettings: (group?: string) => ['admin', 'settings', group] as const,
  adminAnnouncements: (params?: unknown) => ['admin', 'announcements', params] as const,
  adminOrganizerApplications: (params?: unknown) =>
    ['admin', 'organizer-applications', params] as const,
  organizerDashboard: ['organizer', 'dashboard'] as const,
  organizerAnnouncements: ['organizer', 'announcements'] as const,
  organizerSubscription: ['organizer', 'subscription'] as const,
  organizerApplication: (token: string | null) =>
    ['organizer', 'application', token ?? 'mine'] as const,
  organizerEvents: (params?: unknown) => ['organizer', 'events', params] as const,
  organizerEvent: (id: number | string) => ['organizer', 'event', String(id)] as const,
  organizerGuests: (id: number | string, params?: unknown) =>
    ['organizer', 'event', String(id), 'guests', params] as const,
  organizerSeating: (id: number | string) => ['organizer', 'event', String(id), 'seating'] as const,
  organizerRsvps: (id: number | string, params?: unknown) =>
    ['organizer', 'event', String(id), 'rsvps', params] as const,
  organizerRsvpSummary: (id: number | string) =>
    ['organizer', 'event', String(id), 'rsvps', 'summary'] as const,
  organizerRsvpNoResponse: (id: number | string, params?: unknown) =>
    ['organizer', 'event', String(id), 'rsvps', 'no-response', params] as const,
  organizerAttendance: (id: number | string) =>
    ['organizer', 'event', String(id), 'attendance'] as const,
  organizerReports: (id: number | string) => ['organizer', 'event', String(id), 'reports'] as const,
  organizerFeedback: (id: number | string, params?: unknown) =>
    ['organizer', 'event', String(id), 'feedback', params] as const,
  organizerCheckIn: (id: number | string) => ['organizer', 'event', String(id), 'check-in'] as const,
  organizerThemes: ['organizer', 'themes'] as const,
  organizerTemplates: ['organizer', 'templates'] as const,
  invitation: (token: string) => ['invitation', token] as const,
  invitationRsvp: (token: string) => ['invitation', token, 'rsvp'] as const,
  invitationTicket: (token: string) => ['invitation', token, 'ticket'] as const,
  guestInvitations: ['guest', 'invitations'] as const,
};

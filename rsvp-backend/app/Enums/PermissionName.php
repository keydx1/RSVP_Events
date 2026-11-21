<?php

namespace App\Enums;

/**
 * The fixed permission catalog (§5.2). Roles own permissions; users inherit
 * them through their role. Every permission is checked by the `permission`
 * middleware, never by scattering role-name comparisons through controllers.
 */
enum PermissionName: string
{
    // Administration workspace
    case DASHBOARD_VIEW = 'dashboard.view';
    case USERS_VIEW = 'users.view';
    case USERS_MANAGE = 'users.manage';
    case ROLES_VIEW = 'roles.view';
    case ROLES_MANAGE = 'roles.manage';
    case EVENTS_VIEW = 'events.view';
    case EVENTS_MANAGE = 'events.manage';
    case CATEGORIES_MANAGE = 'categories.manage';
    case THEMES_MANAGE = 'themes.manage';
    case TEMPLATES_MANAGE = 'templates.manage';
    case REPORTS_VIEW = 'reports.view';
    case AUDIT_VIEW = 'audit.view';
    case SETTINGS_MANAGE = 'settings.manage';
    case ANNOUNCEMENTS_MANAGE = 'announcements.manage';
    case ORGANIZER_APPLICATIONS_MANAGE = 'organizer.applications.manage';

    // Organizer workspace
    case ORGANIZER_DASHBOARD_VIEW = 'organizer.dashboard.view';
    case ORGANIZER_EVENTS_VIEW = 'organizer.events.view';
    case ORGANIZER_EVENTS_MANAGE = 'organizer.events.manage';
    case ORGANIZER_GUESTS_MANAGE = 'organizer.guests.manage';
    case ORGANIZER_INVITATIONS_SEND = 'organizer.invitations.send';
    case ORGANIZER_RSVPS_MANAGE = 'organizer.rsvps.manage';
    case ORGANIZER_CHECKIN_MANAGE = 'organizer.checkin.manage';
    case ORGANIZER_REPORTS_VIEW = 'organizer.reports.view';
    case ORGANIZER_FEEDBACK_VIEW = 'organizer.feedback.view';
    case ORGANIZER_LIBRARY_MANAGE = 'organizer.library.manage';

    // Guest portal
    case GUEST_INVITATIONS_VIEW = 'guest.invitations.view';
    case GUEST_RSVP_RESPOND = 'guest.rsvp.respond';
    case GUEST_TICKET_VIEW = 'guest.ticket.view';
    case GUEST_FEEDBACK_SUBMIT = 'guest.feedback.submit';

    public static function values(): array
    {
        return array_map(fn (self $c) => $c->value, self::cases());
    }

    public function group(): string
    {
        return match ($this) {
            self::DASHBOARD_VIEW,
            self::USERS_VIEW,
            self::USERS_MANAGE,
            self::ROLES_VIEW,
            self::ROLES_MANAGE,
            self::EVENTS_VIEW,
            self::EVENTS_MANAGE,
            self::CATEGORIES_MANAGE,
            self::THEMES_MANAGE,
            self::TEMPLATES_MANAGE,
            self::REPORTS_VIEW,
            self::AUDIT_VIEW,
            self::SETTINGS_MANAGE,
            self::ANNOUNCEMENTS_MANAGE,
            self::ORGANIZER_APPLICATIONS_MANAGE => 'Administration',

            self::ORGANIZER_DASHBOARD_VIEW,
            self::ORGANIZER_EVENTS_VIEW,
            self::ORGANIZER_EVENTS_MANAGE,
            self::ORGANIZER_GUESTS_MANAGE,
            self::ORGANIZER_INVITATIONS_SEND,
            self::ORGANIZER_RSVPS_MANAGE,
            self::ORGANIZER_CHECKIN_MANAGE,
            self::ORGANIZER_REPORTS_VIEW,
            self::ORGANIZER_FEEDBACK_VIEW,
            self::ORGANIZER_LIBRARY_MANAGE => 'Organizer',

            self::GUEST_INVITATIONS_VIEW,
            self::GUEST_RSVP_RESPOND,
            self::GUEST_TICKET_VIEW,
            self::GUEST_FEEDBACK_SUBMIT => 'Guest portal',
        };
    }

    public function label(): string
    {
        return match ($this) {
            self::DASHBOARD_VIEW => 'View admin dashboard',
            self::USERS_VIEW => 'View users',
            self::USERS_MANAGE => 'Create, edit and delete users',
            self::ROLES_VIEW => 'View roles and permissions',
            self::ROLES_MANAGE => 'Change role permissions',
            self::EVENTS_VIEW => 'View all events',
            self::EVENTS_MANAGE => 'Cancel events',
            self::CATEGORIES_MANAGE => 'Manage event categories',
            self::THEMES_MANAGE => 'Manage themes',
            self::TEMPLATES_MANAGE => 'Manage templates',
            self::REPORTS_VIEW => 'View platform reports',
            self::AUDIT_VIEW => 'View audit logs',
            self::SETTINGS_MANAGE => 'Manage system settings',
            self::ANNOUNCEMENTS_MANAGE => 'Manage announcements',
            self::ORGANIZER_APPLICATIONS_MANAGE => 'Review organizer applications and payments',

            self::ORGANIZER_DASHBOARD_VIEW => 'View organizer dashboard',
            self::ORGANIZER_EVENTS_VIEW => 'View own events',
            self::ORGANIZER_EVENTS_MANAGE => 'Create, edit, publish and delete own events',
            self::ORGANIZER_GUESTS_MANAGE => 'Manage guest lists and imports',
            self::ORGANIZER_INVITATIONS_SEND => 'Send and share invitations',
            self::ORGANIZER_RSVPS_MANAGE => 'Track and update RSVPs',
            self::ORGANIZER_CHECKIN_MANAGE => 'Run check-in and scanning',
            self::ORGANIZER_REPORTS_VIEW => 'View event reports',
            self::ORGANIZER_FEEDBACK_VIEW => 'Read event feedback',
            self::ORGANIZER_LIBRARY_MANAGE => 'Manage own themes and templates',

            self::GUEST_INVITATIONS_VIEW => 'View own invitations',
            self::GUEST_RSVP_RESPOND => 'Respond to invitations',
            self::GUEST_TICKET_VIEW => 'View tickets',
            self::GUEST_FEEDBACK_SUBMIT => 'Submit event feedback',
        };
    }

    /**
     * The permission matrix a freshly seeded role starts with.
     *
     * @return list<string>
     */
    public static function defaultsFor(RoleName $role): array
    {
        return match ($role) {
            // The administrator is the safety net: it always holds the full
            // catalog and cannot be edited through the API.
            RoleName::ADMIN => self::values(),
            // Organizers can also be invitees, so they keep the guest-portal
            // invitation list alongside their own workspace.
            RoleName::ORGANIZER => array_values(array_map(
                fn (self $p) => $p->value,
                array_filter(
                    self::cases(),
                    fn (self $p) => str_starts_with($p->value, 'organizer.')
                        || $p === self::GUEST_INVITATIONS_VIEW
                )
            )),
            RoleName::GUEST => array_values(array_map(
                fn (self $p) => $p->value,
                array_filter(self::cases(), fn (self $p) => str_starts_with($p->value, 'guest.'))
            )),
        };
    }

    /**
     * Catalog consumed by the admin UI.
     *
     * @return list<array{name: string, label: string, group: string}>
     */
    public static function catalog(): array
    {
        return array_map(fn (self $p) => [
            'name' => $p->value,
            'label' => $p->label(),
            'group' => $p->group(),
        ], self::cases());
    }
}

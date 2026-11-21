import type { RoleName } from '@/types/enums';
import type { OrganizerStatus } from '@/types/organizer';

const HOME: Record<RoleName, string> = {
  admin: '/admin/dashboard',
  organizer: '/organizer/dashboard',
  guest: '/guest/invitations',
};

/**
 * The role always comes from the server (`GET /api/user`); there is no role
 * switcher anywhere in the UI.
 *
 * Organizer registration is a separate state machine: an expired organizer is
 * sent to renewal, and a guest with a pending application to its status page.
 */
export function roleHome(
  role: RoleName | null | undefined,
  organizerStatus?: OrganizerStatus | null,
): string {
  if (!role) return '/login';

  if (role === 'organizer') {
    return organizerStatus?.status === 'expired' ? '/organizer/renew' : '/organizer/dashboard';
  }

  if (role === 'guest' && organizerStatus && organizerStatus.status !== 'none') {
    return organizerStatus.status === 'expired' ? '/organizer/renew' : '/organizer/pending';
  }

  return HOME[role] ?? '/login';
}

/** Where a role is allowed to be, used by RequireRole to bounce intruders. */
export function roleArea(role: RoleName | null | undefined): 'admin' | 'organizer' | 'guest' {
  if (role === 'admin') return 'admin';
  if (role === 'organizer') return 'organizer';
  return 'guest';
}

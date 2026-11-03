import type { RoleName } from '@/types/enums';

const HOME: Record<RoleName, string> = {
  admin: '/admin/dashboard',
  organizer: '/organizer/dashboard',
  guest: '/guest/invitations',
};

/**
 * The role always comes from the server (`GET /api/user`); there is no role
 * switcher anywhere in the UI.
 */
export function roleHome(role: RoleName | null | undefined): string {
  if (!role) return '/login';
  return HOME[role] ?? '/login';
}

/** Where a role is allowed to be, used by RequireRole to bounce intruders. */
export function roleArea(role: RoleName | null | undefined): 'admin' | 'organizer' | 'guest' {
  if (role === 'admin') return 'admin';
  if (role === 'organizer') return 'organizer';
  return 'guest';
}

import { useAuthStore } from '@/stores/authStore';
import type { PermissionName, RoleName } from '@/types/enums';

/** True when the current session has the given role. */
export function hasRole(current: RoleName | null, ...allowed: RoleName[]): boolean {
  return current !== null && allowed.includes(current);
}

/** True when the session holds at least one of the listed permissions. */
export function hasPermission(
  granted: PermissionName[],
  ...needed: PermissionName[]
): boolean {
  return needed.some((permission) => granted.includes(permission));
}

export function useAuth() {
  const user = useAuthStore((s) => s.user);
  const role = useAuthStore((s) => s.role);
  const permissions = useAuthStore((s) => s.permissions);
  const organizer = useAuthStore((s) => s.organizer);
  const status = useAuthStore((s) => s.status);

  return {
    user,
    role,
    permissions,
    organizer,
    status,
    isAuthenticated: status === 'authenticated',
    isLoading: status === 'idle' || status === 'loading',
    isAdmin: role === 'admin',
    isOrganizer: role === 'organizer',
    isGuest: role === 'guest',
    can: (...needed: PermissionName[]) => hasPermission(permissions, ...needed),
  };
}

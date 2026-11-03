import { create } from 'zustand';
import * as authApi from '@/api/auth';
import { resetCsrf } from '@/api/client';
import type { PermissionName, RoleName } from '@/types/enums';
import type { User } from '@/types/models';

export type AuthStatus = 'idle' | 'loading' | 'authenticated' | 'guest';

interface AuthState {
  user: User | null;
  role: RoleName | null;
  permissions: PermissionName[];
  status: AuthStatus;
  setSession: (payload: authApi.SessionPayload) => void;
  clear: () => void;
  /** Resolve the session on boot from the httpOnly cookie via GET /api/user. */
  bootstrap: () => Promise<void>;
  signIn: (payload: authApi.LoginPayload) => Promise<RoleName>;
  signUp: (payload: authApi.RegisterPayload) => Promise<RoleName>;
  signOut: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  role: null,
  permissions: [],
  status: 'idle',

  setSession: ({ user, role, permissions }) =>
    set({
      user,
      role: role.name,
      permissions: permissions ?? [],
      status: 'authenticated',
    }),

  clear: () => set({ user: null, role: null, permissions: [], status: 'guest' }),

  bootstrap: async () => {
    set({ status: 'loading' });
    try {
      const session = await authApi.fetchMe();
      set({
        user: session.user,
        role: session.role.name,
        permissions: session.permissions ?? [],
        status: 'authenticated',
      });
    } catch {
      set({ user: null, role: null, permissions: [], status: 'guest' });
    }
  },

  signIn: async (payload) => {
    const session = await authApi.login(payload);
    set({
      user: session.user,
      role: session.role.name,
      permissions: session.permissions ?? [],
      status: 'authenticated',
    });
    return session.role.name;
  },

  signUp: async (payload) => {
    const session = await authApi.register(payload);
    set({
      user: session.user,
      role: session.role.name,
      permissions: session.permissions ?? [],
      status: 'authenticated',
    });
    return session.role.name;
  },

  signOut: async () => {
    try {
      await authApi.logout();
    } finally {
      resetCsrf();
      set({ user: null, role: null, permissions: [], status: 'guest' });
    }
  },
}));

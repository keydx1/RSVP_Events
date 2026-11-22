import { api, ensureCsrf } from './client';
import type { ApiEnvelope } from '@/types/api';
import type { PermissionName, RoleName } from '@/types/enums';
import type { User } from '@/types/models';
import type { OrganizerStatus } from '@/types/organizer';

export interface SessionPayload {
  user: User;
  role: { name: RoleName };
  permissions: PermissionName[];
  organizer?: OrganizerStatus;
}

export interface LoginPayload {
  email: string;
  password: string;
  remember?: boolean;
}

export interface RegisterPayload {
  name: string;
  email: string;
  password: string;
  password_confirmation: string;
}

/**
 * Role is decided server-side — the request carries email + password only
 * (§8.1). Never add a `role` field here.
 */
export async function login(payload: LoginPayload): Promise<SessionPayload> {
  await ensureCsrf();
  const { data } = await api.post<ApiEnvelope<SessionPayload>>('/api/login', payload);
  return data.data;
}

export async function register(payload: RegisterPayload): Promise<SessionPayload> {
  await ensureCsrf();
  const { data } = await api.post<ApiEnvelope<SessionPayload>>('/api/register', payload);
  return data.data;
}

export async function logout(): Promise<void> {
  await ensureCsrf();
  await api.post('/api/logout');
}

export async function fetchMe(): Promise<SessionPayload> {
  const { data } = await api.get<ApiEnvelope<SessionPayload>>('/api/user');
  return data.data;
}

export async function forgotPassword(email: string): Promise<string | null> {
  await ensureCsrf();
  const { data } = await api.post<ApiEnvelope<null>>('/api/forgot-password', { email });
  return data.message;
}
//
export async function verifyResetCode(email: string, code: string): Promise<string | null> {
  await ensureCsrf();
  const { data } = await api.post<ApiEnvelope<null>>('/api/verify-reset-code', { email, code });
  return data.message;
}

export async function resetPassword(payload: {
  email: string;
  code: string;
  password: string;
  password_confirmation: string;
}): Promise<string | null> {
  await ensureCsrf();
  const { data } = await api.post<ApiEnvelope<null>>('/api/reset-password', payload);
  return data.message;
}

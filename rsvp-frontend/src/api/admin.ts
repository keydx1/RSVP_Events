import { api, ensureCsrf } from './client';
import type { ApiEnvelope, ListParams, PaginationMeta } from '@/types/api';
import type {
  AnnouncementAudience,
  PermissionName,
  PermissionOption,
  RoleName,
  UserStatus,
} from '@/types/enums';
import type {
  AdminOverview,
  Announcement,
  AuditLog,
  Event,
  EventCategory,
  Role,
  SystemSetting,
  Template,
  TemplateBlock,
  Theme,
  User,
} from '@/types/models';

export interface Paged<T> {
  items: T[];
  meta: PaginationMeta;
}

function paged<T>(envelope: ApiEnvelope<T[]>): Paged<T> {
  return { items: envelope.data ?? [], meta: envelope.meta ?? {} };
}

/* ── A2 dashboard ─────────────────────────────────────────────────── */

export interface AdminDashboard {
  overview: AdminOverview;
  announcements: Announcement[];
}

export async function fetchAdminDashboard(): Promise<AdminDashboard> {
  const { data } = await api.get<ApiEnvelope<AdminDashboard>>('/api/admin/dashboard/stats');
  return data.data;
}

/* ── A3 / A4 users ────────────────────────────────────────────────── */

export async function listUsers(params: ListParams = {}): Promise<Paged<User>> {
  const { data } = await api.get<ApiEnvelope<User[]>>('/api/admin/users', { params });
  return paged(data);
}

export async function listRoles(): Promise<Role[]> {
  const { data } = await api.get<ApiEnvelope<Role[]>>('/api/admin/roles');
  return data.data;
}

export interface RoleMatrix {
  roles: Role[];
  catalog: PermissionOption[];
}

/** Roles plus the full permission catalog (`meta.catalog`) for the RBAC screen. */
export async function fetchRoleMatrix(): Promise<RoleMatrix> {
  const { data } = await api.get<ApiEnvelope<Role[]>>('/api/admin/roles');
  const meta = (data.meta ?? {}) as { catalog?: PermissionOption[] };
  return { roles: data.data ?? [], catalog: meta.catalog ?? [] };
}

export async function updateRolePermissions(
  roleId: number,
  permissions: PermissionName[],
): Promise<Role> {
  await ensureCsrf();
  const { data } = await api.put<ApiEnvelope<Role>>(`/api/admin/roles/${roleId}/permissions`, {
    permissions,
  });
  return data.data;
}

export interface UserPayload {
  name: string;
  email: string;
  password?: string;
  password_confirmation?: string;
  role: RoleName;
  phone?: string | null;
  status?: UserStatus;
}

export async function createUser(payload: UserPayload): Promise<User> {
  await ensureCsrf();
  const { data } = await api.post<ApiEnvelope<User>>('/api/admin/users', payload);
  return data.data;
}

export async function updateUser(id: number, payload: Partial<UserPayload>): Promise<User> {
  await ensureCsrf();
  const { data } = await api.put<ApiEnvelope<User>>(`/api/admin/users/${id}`, payload);
  return data.data;
}

export async function updateUserRole(id: number, role: RoleName): Promise<User> {
  await ensureCsrf();
  const { data } = await api.patch<ApiEnvelope<User>>(`/api/admin/users/${id}/role`, { role });
  return data.data;
}

export async function deleteUser(id: number): Promise<void> {
  await ensureCsrf();
  await api.delete(`/api/admin/users/${id}`);
}

/* ── A5 event oversight ───────────────────────────────────────────── */

export async function listAdminEvents(params: ListParams = {}): Promise<Paged<Event>> {
  const { data } = await api.get<ApiEnvelope<Event[]>>('/api/admin/events', { params });
  return paged(data);
}

export async function cancelAdminEvent(id: number): Promise<Event> {
  await ensureCsrf();
  const { data } = await api.patch<ApiEnvelope<Event>>(`/api/admin/events/${id}/cancel`);
  return data.data;
}

/* ── A6 categories ────────────────────────────────────────────────── */

export interface CategoryPayload {
  name: string;
  color?: string;
  icon?: string | null;
  sort_order?: number;
  is_active?: boolean;
}

export async function listCategories(params: ListParams = {}): Promise<Paged<EventCategory>> {
  const { data } = await api.get<ApiEnvelope<EventCategory[]>>('/api/admin/categories', { params });
  return paged(data);
}

export async function createCategory(payload: CategoryPayload): Promise<EventCategory> {
  await ensureCsrf();
  const { data } = await api.post<ApiEnvelope<EventCategory>>('/api/admin/categories', payload);
  return data.data;
}

export async function updateCategory(id: number, payload: Partial<CategoryPayload>): Promise<EventCategory> {
  await ensureCsrf();
  const { data } = await api.put<ApiEnvelope<EventCategory>>(`/api/admin/categories/${id}`, payload);
  return data.data;
}

export async function deleteCategory(id: number): Promise<void> {
  await ensureCsrf();
  await api.delete(`/api/admin/categories/${id}`);
}

/* ── A7 themes ────────────────────────────────────────────────────── */

export interface ThemePayload {
  name: string;
  colors?: Record<string, string>;
  fonts?: Record<string, string>;
  is_active?: boolean;
}

export async function listThemes(params: ListParams = {}): Promise<Paged<Theme>> {
  const { data } = await api.get<ApiEnvelope<Theme[]>>('/api/admin/themes', { params });
  return paged(data);
}

export async function createTheme(payload: ThemePayload): Promise<Theme> {
  await ensureCsrf();
  const { data } = await api.post<ApiEnvelope<Theme>>('/api/admin/themes', payload);
  return data.data;
}

export async function updateTheme(id: number, payload: Partial<ThemePayload>): Promise<Theme> {
  await ensureCsrf();
  const { data } = await api.put<ApiEnvelope<Theme>>(`/api/admin/themes/${id}`, payload);
  return data.data;
}

export async function deleteTheme(id: number): Promise<void> {
  await ensureCsrf();
  await api.delete(`/api/admin/themes/${id}`);
}

/* ── A8 templates ─────────────────────────────────────────────────── */

export interface TemplatePayload {
  name: string;
  theme_id?: number | null;
  blocks?: TemplateBlock[];
  is_active?: boolean;
}

export async function listTemplates(params: ListParams = {}): Promise<Paged<Template>> {
  const { data } = await api.get<ApiEnvelope<Template[]>>('/api/admin/templates', { params });
  return paged(data);
}

export async function createTemplate(payload: TemplatePayload): Promise<Template> {
  await ensureCsrf();
  const { data } = await api.post<ApiEnvelope<Template>>('/api/admin/templates', payload);
  return data.data;
}

export async function updateTemplate(id: number, payload: Partial<TemplatePayload>): Promise<Template> {
  await ensureCsrf();
  const { data } = await api.put<ApiEnvelope<Template>>(`/api/admin/templates/${id}`, payload);
  return data.data;
}

export async function deleteTemplate(id: number): Promise<void> {
  await ensureCsrf();
  await api.delete(`/api/admin/templates/${id}`);
}

/* ── A9 reports ───────────────────────────────────────────────────── */

export async function fetchAdminReports(): Promise<AdminOverview> {
  const { data } = await api.get<ApiEnvelope<AdminOverview>>('/api/admin/reports/overview');
  return data.data;
}

/* ── A10 audit logs ───────────────────────────────────────────────── */

export async function listAuditLogs(params: ListParams = {}): Promise<Paged<AuditLog>> {
  const { data } = await api.get<ApiEnvelope<AuditLog[]>>('/api/admin/audit-logs', { params });
  return paged(data);
}

/* ── A11 settings ─────────────────────────────────────────────────── */

export async function listSettings(group?: string): Promise<{ items: SystemSetting[]; groups: string[] }> {
  const { data } = await api.get<ApiEnvelope<SystemSetting[]>>('/api/admin/settings', {
    params: group ? { group } : undefined,
  });
  return { items: data.data ?? [], groups: (data.meta as { groups?: string[] })?.groups ?? [] };
}

export async function updateSettings(
  settings: Array<{ key: string; value: string | number | boolean | null }>,
): Promise<SystemSetting[]> {
  await ensureCsrf();
  const { data } = await api.put<ApiEnvelope<SystemSetting[]>>('/api/admin/settings', { settings });
  return data.data ?? [];
}

/* ── A12 announcements ────────────────────────────────────────────── */

export interface AnnouncementPayload {
  title: string;
  body: string;
  audience?: AnnouncementAudience;
  channels?: string[];
  expires_at?: string | null;
}

export async function listAnnouncements(params: ListParams = {}): Promise<Paged<Announcement>> {
  const { data } = await api.get<ApiEnvelope<Announcement[]>>('/api/admin/announcements', { params });
  return paged(data);
}

export async function createAnnouncement(payload: AnnouncementPayload): Promise<Announcement> {
  await ensureCsrf();
  const { data } = await api.post<ApiEnvelope<Announcement>>('/api/admin/announcements', payload);
  return data.data;
}

export async function deleteAnnouncement(id: number): Promise<void> {
  await ensureCsrf();
  await api.delete(`/api/admin/announcements/${id}`);
}

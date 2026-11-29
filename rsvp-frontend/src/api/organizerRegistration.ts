import { api, ensureCsrf } from './client';
import type { ApiEnvelope, ListParams } from '@/types/api';
import type {
  AdminOrganizerApplication,
  OrganizerApplicationList,
  OrganizerApplicationPayload,
  OrganizerApplicationState,
  OrganizerSubscriptionInfo,
} from '@/types/organizer';

export interface OrganizerSignupPayload {
  name: string;
  email: string;
  password: string;
  password_confirmation: string;
  phone: string;
  organization_name: string;
  event_types: string[];
  valid_id_name: string;
  valid_id: File;
  terms: boolean;
}

/** Public organizer sign-up: creates a guest account + pending application. */
export async function createOrganizerApplication(
  payload: OrganizerSignupPayload,
): Promise<OrganizerApplicationPayload> {
  await ensureCsrf();

  const body = new FormData();
  body.append('name', payload.name);
  body.append('email', payload.email);
  body.append('password', payload.password);
  body.append('password_confirmation', payload.password_confirmation);
  body.append('phone', payload.phone);
  body.append('organization_name', payload.organization_name);
  body.append('valid_id_name', payload.valid_id_name);
  payload.event_types.forEach((type) => body.append('event_types[]', type));
  body.append('valid_id', payload.valid_id);
  body.append('terms', payload.terms ? '1' : '0');

  const { data } = await api.post<ApiEnvelope<OrganizerApplicationPayload>>(
    '/api/organizer-applications',
    body,
    { headers: { 'Content-Type': 'multipart/form-data' } },
  );
  return data.data;
}

export interface MyOrganizerSignupPayload {
  phone: string;
  organization_name: string;
  event_types: string[];
  valid_id_name: string;
  valid_id: File;
  terms: boolean;
}

/**
 * Signed-in guest application: the session account is reused, so the form
 * never asks for the email or password a second time.
 */
export async function createMyOrganizerApplication(
  payload: MyOrganizerSignupPayload,
): Promise<OrganizerApplicationPayload> {
  await ensureCsrf();

  const body = new FormData();
  body.append('phone', payload.phone);
  body.append('organization_name', payload.organization_name);
  body.append('valid_id_name', payload.valid_id_name);
  payload.event_types.forEach((type) => body.append('event_types[]', type));
  body.append('valid_id', payload.valid_id);
  body.append('terms', payload.terms ? '1' : '0');

  const { data } = await api.post<ApiEnvelope<OrganizerApplicationPayload>>(
    '/api/organizer-applications/mine',
    body,
    { headers: { 'Content-Type': 'multipart/form-data' } },
  );
  return data.data;
}

export async function fetchOrganizerApplication(
  token: string,
): Promise<OrganizerApplicationState> {
  const { data } = await api.get<ApiEnvelope<OrganizerApplicationState>>(
    `/api/organizer-applications/${token}/status`,
  );
  return data.data;
}

/** Fallback for the pending page after the browser token is gone. */
export async function fetchMyOrganizerApplication(): Promise<OrganizerApplicationState> {
  const { data } = await api.get<ApiEnvelope<OrganizerApplicationState>>(
    '/api/organizer-applications/status',
  );
  return data.data;
}

export interface OrganizerProofPayload {
  proof: File;
  gcash_reference: string;
  gcash_sender_number: string;
}

/** GCash receipt upload — only `gcash_receipt` is ever sent. */
export async function uploadOrganizerProof(
  token: string,
  payload: OrganizerProofPayload,
): Promise<OrganizerApplicationState> {
  await ensureCsrf();

  const body = new FormData();
  body.append('proof', payload.proof);
  body.append('proof_type', 'gcash_receipt');
  body.append('gcash_reference', payload.gcash_reference);
  body.append('gcash_sender_number', payload.gcash_sender_number);
  body.append('declared_amount', '20000');
  body.append('recipient_confirmed', '1');

  const { data } = await api.post<ApiEnvelope<OrganizerApplicationState>>(
    `/api/organizer-applications/${token}/proof`,
    body,
    { headers: { 'Content-Type': 'multipart/form-data' } },
  );
  return data.data;
}

/** Start a hosted PayMongo checkout (only available in gateway mode). */
export async function startOrganizerCheckout(token: string): Promise<string> {
  await ensureCsrf();
  const { data } = await api.post<ApiEnvelope<{ checkout_url: string }>>(
    `/api/organizer-applications/${token}/checkout`,
  );
  return data.data.checkout_url;
}

export async function fetchOrganizerSubscription(): Promise<OrganizerSubscriptionInfo> {
  const { data } = await api.get<ApiEnvelope<OrganizerSubscriptionInfo>>('/api/organizer/subscription');
  return data.data;
}

/** Renewal starts a fresh application; the paid month extends the current end. */
export async function startOrganizerRenewal(): Promise<OrganizerApplicationPayload> {
  await ensureCsrf();
  const { data } = await api.post<ApiEnvelope<OrganizerApplicationPayload>>(
    '/api/organizer/subscription/renew',
  );
  return data.data;
}

/* ── Admin review ─────────────────────────────────────────────────── */

export async function listOrganizerApplications(
  params: ListParams = {},
): Promise<OrganizerApplicationList> {
  const { data } = await api.get<ApiEnvelope<AdminOrganizerApplication[]>>(
    '/api/admin/organizer-applications',
    { params },
  );
  return { items: data.data ?? [], meta: data.meta ?? {} };
}

export async function approveOrganizerApplication(
  id: number,
): Promise<AdminOrganizerApplication> {
  await ensureCsrf();
  const { data } = await api.patch<ApiEnvelope<AdminOrganizerApplication>>(
    `/api/admin/organizer-applications/${id}/approve`,
  );
  return data.data;
}

export async function rejectOrganizerApplication(
  id: number,
  reason: string,
): Promise<AdminOrganizerApplication> {
  await ensureCsrf();
  const { data } = await api.patch<ApiEnvelope<AdminOrganizerApplication>>(
    `/api/admin/organizer-applications/${id}/reject`,
    { reason },
  );
  return data.data;
}

export async function releaseOrganizerReference(
  id: number,
): Promise<AdminOrganizerApplication> {
  await ensureCsrf();
  const { data } = await api.patch<ApiEnvelope<AdminOrganizerApplication>>(
    `/api/admin/organizer-applications/${id}/release-reference`,
  );
  return data.data;
}

export async function deleteOrganizerApplication(id: number): Promise<void> {
  await ensureCsrf();
  await api.delete(`/api/admin/organizer-applications/${id}`);
}

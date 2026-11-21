import type { PaginationMeta } from './api';

export const ORGANIZER_APPLICATION_STATUSES = [
  'payment_pending',
  'pending_review',
  'paid',
  'rejected',
  'expired',
] as const;

export type OrganizerApplicationStatus = (typeof ORGANIZER_APPLICATION_STATUSES)[number];

/** Landing-page state resolved server-side from role + paid month + application. */
export type OrganizerStatusName =
  | 'none'
  | 'active'
  | 'payment_pending'
  | 'pending_review'
  | 'paid'
  | 'rejected'
  | 'expired';

export interface OrganizerStatus {
  status: OrganizerStatusName;
  until: string | null;
}

export interface OrganizerPaymentConfig {
  /** Price in centavos — 100 means ₱1.00. */
  amount: number;
  currency: string;
  gcash_number: string;
  gcash_name: string;
  mode: 'manual' | 'gateway';
  gateway: string;
  gateway_enabled: boolean;
  period_days: number;
  checkout_url?: string | null;
}

export interface OrganizerApplicationPayload {
  application_token: string;
  status: OrganizerApplicationStatus;
  payment: OrganizerPaymentConfig;
}

export interface OrganizerApplicationState {
  application_token: string | null;
  status: 'none' | OrganizerApplicationStatus;
  status_label: string | null;
  is_renewal?: boolean;
  rejection_reason: string | null;
  reviewed_at?: string | null;
  created_at?: string | null;
  payment: OrganizerPaymentConfig;
  organizer_until: string | null;
}

export interface OrganizerOpenApplication {
  application_token: string;
  status: OrganizerApplicationStatus;
  is_renewal: boolean;
}

export interface OrganizerSubscriptionInfo {
  organizer: OrganizerStatus;
  payment: OrganizerPaymentConfig;
  open_application: OrganizerOpenApplication | null;
}

export interface AdminOrganizerApplication {
  id: number;
  user_id: number | null;
  full_name: string;
  valid_id_name: string | null;
  email: string;
  phone: string;
  organization_name: string | null;
  event_types: string[];
  status: OrganizerApplicationStatus;
  status_label: string | null;
  is_renewal: boolean;
  amount: number;
  declared_amount: number | null;
  gcash_reference: string | null;
  gcash_sender_number: string | null;
  proof_type: string | null;
  proof_uploaded_at: string | null;
  has_proof: boolean;
  has_valid_id: boolean;
  proof_url: string | null;
  valid_id_url: string | null;
  reference_claimed_elsewhere: boolean;
  rejection_reason: string | null;
  reviewer?: string | null;
  reviewed_at: string | null;
  organizer_until: string | null;
  created_at: string | null;
}

export interface OrganizerApplicationList {
  items: AdminOrganizerApplication[];
  meta: PaginationMeta & { status_counts?: Record<string, number> };
}

/** Every endpoint answers with this shape (§5.4). */
export interface ApiEnvelope<T> {
  data: T;
  meta: PaginationMeta;
  message: string | null;
  /** Field-keyed errors, exactly what react-hook-form's setError consumes. */
  errors: Record<string, string[]> | null;
}

export interface PaginationMeta {
  page?: number;
  per_page?: number;
  total?: number;
  last_page?: number;
}

/** Normalised error surfaced to the UI. */
export interface ApiErrorBody {
  status: number;
  message: string;
  errors: Record<string, string[]>;
  /** Seconds until the request may be retried (429 Retry-After). */
  retryAfter?: number;
}

export interface ListParams {
  page?: number;
  per_page?: number;
  search?: string;
  [key: string]: string | number | boolean | undefined;
}

import axios, { AxiosError, type AxiosInstance } from 'axios';
import type { ApiEnvelope, ApiErrorBody } from '@/types/api';

/*
 * In development the Vite proxy (see vite.config.ts) forwards /api and /sanctum
 * to the backend, so requests stay same-origin with whatever host the developer
 * opened — localhost or 127.0.0.1. A configured VITE_API_URL would point at a
 * *different* host (e.g. localhost:8000 from a 127.0.0.1:5173 page); the session
 * cookie is then on another host, the browser hides its XSRF cookie from the
 * page's JavaScript, and every write fails with "CSRF token mismatch". So the
 * dev build always uses relative URLs and ignores VITE_API_URL. In production
 * the build is served from the same origin as Laravel and VITE_API_URL is empty.
 */
const baseURL = import.meta.env.DEV ? '' : (import.meta.env.VITE_API_URL ?? '');

export const api: AxiosInstance = axios.create({
  baseURL,
  withCredentials: true, // REQUIRED for the Sanctum cookie session
  /*
   * Axios only attaches the XSRF header automatically for same-origin calls.
   * When VITE_API_URL points at the backend on another port (e.g. :8000), the
   * request is cross-origin and the header would be dropped, producing a
   * "CSRF token mismatch" (419) on every write. Force the token to be sent.
   */
  withXSRFToken: true,
  headers: {
    Accept: 'application/json',
    'X-Requested-With': 'XMLHttpRequest',
  },
  xsrfCookieName: 'XSRF-TOKEN',
  xsrfHeaderName: 'X-XSRF-TOKEN',
});

/** Fetch the CSRF cookie once per session, before the first write. */
let csrfReady: Promise<void> | null = null;

export function ensureCsrf(): Promise<void> {
  csrfReady ??= api.get('/sanctum/csrf-cookie').then(() => undefined);
  return csrfReady;
}

/** Clear the cached cookie promise (used after logout / a 401 / a 419). */
export function resetCsrf(): void {
  csrfReady = null;
}

type UnauthorizedHandler = () => void;
let onUnauthorized: UnauthorizedHandler | null = null;

export function setUnauthorizedHandler(handler: UnauthorizedHandler | null): void {
  onUnauthorized = handler;
}

/** Normalise any axios failure into the envelope's error shape. */
export function toApiError(error: unknown): ApiErrorBody {
  if (error instanceof AxiosError) {
    const status = error.response?.status ?? 0;
    const body = error.response?.data as Partial<ApiEnvelope<unknown>> | undefined;

    const errors: Record<string, string[]> = {};
    if (body?.errors && typeof body.errors === 'object') {
      for (const [field, messages] of Object.entries(body.errors)) {
        errors[field] = Array.isArray(messages) ? messages.map(String) : [String(messages)];
      }
    }

    /*
     * Never surface axios' own wording. "Request failed with status code 500"
     * is a stack trace in a sentence; each status gets copy a person can act on.
     */
    const fallbackMessage =
      status === 0
        ? 'We could not reach the server. Check your connection and try again.'
        : status === 401
          ? 'Your session has expired. Please sign in again.'
          : status === 403
            ? 'You do not have permission to do that.'
            : status === 404
              ? 'That item could not be found.'
              : status === 409
                ? 'That action conflicts with the current state. Refresh and try again.'
                : status === 419
                  ? 'Your session expired. Refresh the page and try again.'
                  : status === 422
                    ? 'Please check the highlighted fields.'
                    : status === 429
                      ? 'Too many attempts. Please wait a moment and try again.'
                      : status >= 500
                        ? 'The server ran into a problem. Please try again in a moment.'
                        : 'Something went wrong. Please try again.';

    const message = body?.message ?? fallbackMessage;

    // 429 responses carry the real wait on Retry-After; the login countdown
    // shows it instead of guessing a fixed number of seconds.
    const retryAfterSeconds = Number(error.response?.headers?.['retry-after']);
    const retryAfter = Number.isFinite(retryAfterSeconds) && retryAfterSeconds > 0
      ? retryAfterSeconds
      : undefined;

    return { status, message, errors, retryAfter };
  }

  return {
    status: 0,
    message: error instanceof Error ? error.message : 'Something went wrong.',
    errors: {},
  };
}

api.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    const status = error instanceof AxiosError ? error.response?.status : undefined;

    /*
     * An expired organizer month is a 403 with errors.subscription = ['expired'].
     * Send that user to renewal without ending their session: guest features
     * (invitations, tickets) must keep working.
     */
    if (status === 403 && error instanceof AxiosError) {
      const body = error.response?.data as { errors?: Record<string, string[]> } | undefined;
      const subscription = body?.errors?.subscription;

      if (
        typeof window !== 'undefined' &&
        Array.isArray(subscription) &&
        subscription.includes('expired') &&
        !window.location.pathname.startsWith('/organizer/renew')
      ) {
        window.location.assign('/organizer/renew');
      }
    }

    if (status === 401) {
      resetCsrf();
      onUnauthorized?.();
    }

    // A stale CSRF cookie (419) invalidates the cached promise so the next
    // write refetches it instead of failing forever.
    if (status === 419) {
      resetCsrf();
    }

    return Promise.reject(error);
  },
);

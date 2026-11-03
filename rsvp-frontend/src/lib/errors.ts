import { toApiError } from '@/api/client';

/**
 * Turn anything thrown into one sentence a guest can read.
 *
 * React Query hands the raw error to every ErrorState, so without this the
 * screen shows transport strings such as "Request failed with status code 500"
 * or a SQLSTATE leak. Those are developer text, not product copy.
 */
const LEAKED =
  /Request failed with status code|Network Error|ECONNREFUSED|SQLSTATE|timeout of \d+ms|AxiosError/i;

export function toUserMessage(reason: unknown, fallback = 'Please try again in a moment.'): string {
  if (typeof reason === 'string') {
    const trimmed = reason.trim();
    if (!trimmed || LEAKED.test(trimmed)) return fallback;
    return trimmed;
  }

  if (!reason) return fallback;

  const { status, message } = toApiError(reason);

  if (!message || LEAKED.test(message)) {
    return status >= 500 || status === 0
      ? 'The server ran into a problem. Please try again in a moment.'
      : fallback;
  }

  return message;
}

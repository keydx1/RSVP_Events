/**
 * Which broadcasts an organizer has already opened, and which ones they have
 * deleted from the bell. Both are per account and live in the browser: the
 * bell is a hint, never a source of truth, so no table or write is needed.
 */
const SEEN_PREFIX = 'announcements-seen';
const HIDDEN_PREFIX = 'announcements-hidden';

function storageKey(prefix: string, userId: number | string | null): string {
  return `${prefix}:${userId ?? 'anonymous'}`;
}

function readIds(key: string): number[] {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];

    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((id): id is number => typeof id === 'number' && Number.isFinite(id))
      : [];
  } catch {
    // Private mode, a full quota or hand-edited JSON must not break the header.
    return [];
  }
}

function writeIds(key: string, ids: number[]): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(ids));
  } catch {
    // Ignored on purpose: the bell is a hint, never a source of truth.
  }
}

export function readSeenIds(userId: number | string | null): number[] {
  return readIds(storageKey(SEEN_PREFIX, userId));
}

export function rememberSeenIds(userId: number | string | null, ids: number[]): void {
  writeIds(storageKey(SEEN_PREFIX, userId), ids);
}

/** Notifications the organizer deleted from the bell. */
export function readHiddenIds(userId: number | string | null): number[] {
  return readIds(storageKey(HIDDEN_PREFIX, userId));
}

export function rememberHiddenIds(userId: number | string | null, ids: number[]): void {
  writeIds(storageKey(HIDDEN_PREFIX, userId), ids);
}

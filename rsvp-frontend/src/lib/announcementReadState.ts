/**
 * Which broadcasts an organizer has already opened. The badge only needs to
 * survive a reload, so read state lives in the browser per account instead of
 * a table and a write on every glance at the bell.
 */
const PREFIX = 'announcements-seen';

function storageKey(userId: number | string | null): string {
  return `${PREFIX}:${userId ?? 'anonymous'}`;
}

export function readSeenIds(userId: number | string | null): number[] {
  try {
    const raw = window.localStorage.getItem(storageKey(userId));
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

export function rememberSeenIds(userId: number | string | null, ids: number[]): void {
  try {
    window.localStorage.setItem(storageKey(userId), JSON.stringify(ids));
  } catch {
    // Ignored on purpose: the badge is a hint, never a source of truth.
  }
}

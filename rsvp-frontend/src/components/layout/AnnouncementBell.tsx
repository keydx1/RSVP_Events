import { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Bell, Trash2 } from 'lucide-react';
import { listOrganizerAnnouncements } from '@/api/organizer';
import { QUERY_KEYS } from '@/lib/constants';
import { formatDateTime } from '@/lib/formatters';
import {
  readHiddenIds,
  readSeenIds,
  rememberHiddenIds,
  rememberSeenIds,
} from '@/lib/announcementReadState';
import { useAuth } from '@/hooks/useAuth';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import type { Announcement } from '@/types/models';

/**
 * Sits in the organizer top bar next to the theme switch. The badge counts
 * broadcasts this account has not opened yet; opening the panel clears it.
 *
 * The organizer can delete a notification from their own bell. Deleting only
 * hides it for this account (the admin still owns the broadcast), so the state
 * lives next to the read state in the browser instead of on the server.
 */
export function AnnouncementBell() {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const [open, setOpen] = useState(false);
  const [seen, setSeen] = useState<number[]>(() => readSeenIds(userId));
  const [hidden, setHidden] = useState<number[]>(() => readHiddenIds(userId));
  const [pendingDelete, setPendingDelete] = useState<Announcement | null>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);

  // Read and deleted state are per account: switching users must not inherit
  // another organizer's bell.
  useEffect(() => {
    setSeen(readSeenIds(userId));
    setHidden(readHiddenIds(userId));
  }, [userId]);

  const { data: announcements = [] } = useQuery({
    queryKey: QUERY_KEYS.organizerAnnouncements,
    queryFn: listOrganizerAnnouncements,
    staleTime: 60_000,
  });

  const visible = useMemo(
    () => announcements.filter((announcement) => !hidden.includes(announcement.id)),
    [announcements, hidden],
  );

  const unread = useMemo(
    () => visible.filter((announcement) => !seen.includes(announcement.id)).length,
    [visible, seen],
  );

  // Clicking elsewhere or pressing Escape closes the panel.
  useEffect(() => {
    if (!open) return;

    function onPointerDown(event: MouseEvent) {
      if (!wrapperRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false);
    }

    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  function dismiss(id: number) {
    const ids = [...new Set([...hidden, id])];
    rememberHiddenIds(userId, ids);
    setHidden(ids);
  }

  function toggle() {
    const next = !open;
    setOpen(next);

    if (next && visible.length > 0) {
      // Union with the previous list so an older broadcast stays read.
      const ids = [...new Set([...seen, ...visible.map((announcement) => announcement.id)])];
      rememberSeenIds(userId, ids);
      setSeen(ids);
    }
  }

  return (
    <div ref={wrapperRef} className="relative">
      <button
        type="button"
        onClick={toggle}
        aria-label={unread > 0 ? `Announcements, ${unread} new` : 'Announcements'}
        aria-expanded={open}
        aria-haspopup="dialog"
        title="Announcements"
        className="rsvp-icon-button relative"
      >
        <Bell size={17} aria-hidden="true" />
        {unread > 0 && (
          <span
            aria-hidden="true"
            className="absolute -top-1 -right-1 grid h-4 min-w-4 place-items-center rounded-full bg-danger px-1 text-[10px] leading-none font-bold text-white"
          >
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Announcements"
          className="absolute right-0 z-50 mt-2 w-[min(20rem,calc(100vw-4.5rem))] overflow-hidden rounded-[var(--radius-md)] border border-line bg-surface shadow-[var(--shadow-lg)]"
        >
          <div className="border-b border-line px-3 py-2.5">
            <p className="font-display text-sm font-bold">Announcements</p>
            <p className="text-xs text-muted">Messages from the platform team.</p>
          </div>

          {visible.length === 0 ? (
            <p className="px-3 py-6 text-center text-sm text-muted">No announcements yet.</p>
          ) : (
            <ul className="max-h-80 divide-y divide-[var(--line)] overflow-y-auto">
              {visible.map((announcement) => (
                <li key={announcement.id} className="flex items-start gap-2 px-3 py-2.5">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold">{announcement.title}</p>
                    <p className="mt-1 text-sm whitespace-pre-line text-muted">{announcement.body}</p>
                    <p className="rsvp-hint mt-1">{formatDateTime(announcement.published_at)}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPendingDelete(announcement)}
                    aria-label={`Delete notification ${announcement.title}`}
                    title="Delete notification"
                    className="shrink-0 rounded-[var(--radius-sm)] p-1.5 text-muted hover:bg-danger-bg hover:text-danger"
                  >
                    <Trash2 size={14} aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Delete this notification?"
        message={`"${pendingDelete?.title ?? ''}" will be removed from your bell. Other accounts keep their own copy.`}
        confirmLabel="Delete notification"
        centered
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => {
          if (pendingDelete) dismiss(pendingDelete.id);
          setPendingDelete(null);
        }}
      />
    </div>
  );
}

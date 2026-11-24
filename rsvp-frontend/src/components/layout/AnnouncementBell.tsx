import { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Bell } from 'lucide-react';
import { listOrganizerAnnouncements } from '@/api/organizer';
import { QUERY_KEYS } from '@/lib/constants';
import { formatDateTime } from '@/lib/formatters';
import { readSeenIds, rememberSeenIds } from '@/lib/announcementReadState';
import { useAuth } from '@/hooks/useAuth';

/**
 * Sits in the organizer top bar next to the theme switch. The badge counts
 * broadcasts this account has not opened yet; opening the panel clears it.
 */
export function AnnouncementBell() {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const [open, setOpen] = useState(false);
  const [seen, setSeen] = useState<number[]>(() => readSeenIds(userId));
  const wrapperRef = useRef<HTMLDivElement>(null);

  // Read state is per account: switching users must not inherit the badge.
  useEffect(() => {
    setSeen(readSeenIds(userId));
  }, [userId]);

  const { data: announcements = [] } = useQuery({
    queryKey: QUERY_KEYS.organizerAnnouncements,
    queryFn: listOrganizerAnnouncements,
    staleTime: 60_000,
  });

  const unread = useMemo(
    () => announcements.filter((announcement) => !seen.includes(announcement.id)).length,
    [announcements, seen],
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

  function toggle() {
    const next = !open;
    setOpen(next);

    if (next && announcements.length > 0) {
      // Union with the previous list so an older broadcast stays read.
      const ids = [...new Set([...seen, ...announcements.map((announcement) => announcement.id)])];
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

          {announcements.length === 0 ? (
            <p className="px-3 py-6 text-center text-sm text-muted">No announcements yet.</p>
          ) : (
            <ul className="max-h-80 divide-y divide-[var(--line)] overflow-y-auto">
              {announcements.map((announcement) => (
                <li key={announcement.id} className="px-3 py-2.5">
                  <p className="text-sm font-semibold">{announcement.title}</p>
                  <p className="mt-1 text-sm whitespace-pre-line text-muted">{announcement.body}</p>
                  <p className="rsvp-hint mt-1">{formatDateTime(announcement.published_at)}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

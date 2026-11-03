import { useEffect, type ReactNode } from 'react';
import { Link, Outlet, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Mail, Home } from 'lucide-react';
import { AppShell } from './AppShell';
import type { NavItem } from './SidebarNav';
import { buildGuestNav } from './guestNav';
import { getInvitation } from '@/api/invitations';
import { QUERY_KEYS } from '@/lib/constants';
import { countdown, formatDate } from '@/lib/formatters';
import { Skeleton } from '@/components/ui/States';
import { useAuthStore } from '@/stores/authStore';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/Button';

interface GuestLayoutProps {
  /** Rendered above the nav list inside the sidebar header. */
  sidebarHeader?: ReactNode;
}

export function GuestLayout({ sidebarHeader }: GuestLayoutProps) {
  const { token } = useParams<{ token?: string }>();
  const { user } = useAuth();
  const signOut = useAuthStore((s) => s.signOut);

  const invitationQuery = useQuery({
    queryKey: QUERY_KEYS.invitation(token ?? ''),
    queryFn: () => getInvitation(token as string),
    enabled: Boolean(token),
    staleTime: 15_000,
  });

  const permissions = invitationQuery.data?.permissions;
  const event = invitationQuery.data?.event;

  // The guest portal is phone-first, so the drawer starts closed on every
  // event change and the page title tracks the event.
  useEffect(() => {
    /* no-op: the shell already closes the drawer on navigation */
  }, [token]);

  const base = `/guest/${token ?? ''}`;

  const nav: NavItem[] = token
    ? buildGuestNav(base, permissions)
    : [{ label: 'My invitations', to: '/guest/invitations', icon: Home }];

  const header = sidebarHeader ?? (
    <div className="flex flex-col gap-3">
      <Link
        to="/guest/invitations"
        className="flex items-center gap-2.5 rounded-[var(--radius-sm)] px-1 py-1 hover:bg-bg"
      >
        <span className="grid h-9 w-9 place-items-center rounded-[var(--radius-sm)] bg-primary text-[color:var(--on-accent)] font-display font-bold">
          R
        </span>
        <span>
          <span className="block font-display text-base font-bold leading-tight">RSVP</span>
          <span className="block text-xs text-muted">Guest portal</span>
        </span>
      </Link>

      {token && invitationQuery.isLoading && <Skeleton className="h-24 w-full" />}

      {token && event && (
        <div className="rounded-[var(--radius-sm)] border border-line bg-bg p-3">
          <p className="font-display text-sm font-bold leading-snug">{event.title}</p>
          <p className="mt-1 text-xs text-muted">
            {formatDate(event.starts_at ?? event.ends_at)}
            {event.venue_name ? ` · ${event.venue_name}` : ''}
          </p>
          {event.starts_at && (
            <p className="mt-1.5 text-xs font-semibold text-primary-strong">
              {event.is_over ? 'Event finished' : `Starts ${countdown(event.starts_at)}`}
            </p>
          )}
        </div>
      )}
    </div>
  );

  return (
    <AppShell
      title={event?.title ?? 'Guest portal'}
      navItems={nav}
      sidebarHeader={header}
      sidebarFooter={
        <div className="flex flex-col gap-2">
          <Link to="/guest/invitations" className="rsvp-nav-item">
            <Mail size={17} aria-hidden="true" />
            <span>All invitations</span>
          </Link>
          {user && (
            // The footer is a column flex container, so this row stretches to
            // the full sidebar width; without the wrapper the button would
            // fill it and `justify-center` would centre "Sign out" instead of
            // aligning it with the nav rows above.
            <div className="flex items-center justify-start">
              <Button variant="ghost" size="sm" onClick={() => void signOut()}>
                Sign out
              </Button>
            </div>
          )}
        </div>
      }
    >
      <Outlet />
    </AppShell>
  );
}

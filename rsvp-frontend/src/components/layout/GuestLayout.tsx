import { useEffect, useState, type ReactNode } from 'react';
import { Link, Outlet, useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Mail, Home, LogOut } from 'lucide-react';
import { AppShell } from './AppShell';
import { Brand } from './Brand';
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
  const navigate = useNavigate();
  const [signingOut, setSigningOut] = useState(false);

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await signOut();
    } finally {
      // The store is cleared even if the network call fails, so leave the
      // guest area either way instead of staying on a signed-out screen.
      navigate('/login', { replace: true });
      setSigningOut(false);
    }
  }

  const invitationQuery = useQuery({
    queryKey: QUERY_KEYS.invitation(token ?? ''),
    queryFn: () => getInvitation(token as string),
    enabled: Boolean(token),
    staleTime: 15_000,
  });

  const event = invitationQuery.data?.event;

  // The guest portal is phone-first, so the drawer starts closed on every
  // event change and the page title tracks the event.
  useEffect(() => {
    /* no-op: the shell already closes the drawer on navigation */
  }, [token]);

  const base = `/guest/${token ?? ''}`;

  const nav: NavItem[] = token
    ? buildGuestNav(base)
    : [{ label: 'My invitations', to: '/guest/invitations', icon: Home }];

  const header = sidebarHeader ?? (
    <div className="flex flex-col gap-3">
      <Brand to="/guest/invitations" subtitle="Guest portal" />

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
      topbarActions={
        user ? (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => void handleSignOut()}
            loading={signingOut}
            icon={<LogOut size={16} aria-hidden="true" />}
          >
            <span className="hidden sm:inline">Sign out</span>
            <span className="sr-only sm:hidden">Sign out</span>
          </Button>
        ) : undefined
      }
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
              <Button
                variant="ghost"
                size="sm"
                onClick={() => void handleSignOut()}
                loading={signingOut}
                icon={<LogOut size={15} aria-hidden="true" />}
              >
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

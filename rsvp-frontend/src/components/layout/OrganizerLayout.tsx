import { useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  CalendarRange,
  Palette,
  LayoutTemplate,
  Users,
  ClipboardList,
  Ticket,
  ScanLine,
  ChartColumn,
  Mail,
  UserCheck,
} from 'lucide-react';
import { AppShell, SidebarBrand, SidebarUserFooter } from './AppShell';
import { AnnouncementBell } from './AnnouncementBell';
import type { NavItem } from './SidebarNav';
import { useAuthStore } from '@/stores/authStore';
import { useAuth } from '@/hooks/useAuth';
import { ROLE_LABELS } from '@/types/enums';

const NAV: NavItem[] = [
  {
    label: 'Dashboard',
    to: '/organizer/dashboard',
    icon: LayoutDashboard,
    permission: 'organizer.dashboard.view',
  },
  {
    label: 'My events',
    to: '/organizer/events',
    icon: CalendarRange,
    end: true,
    permission: 'organizer.events.view',
  },
  { label: 'Themes', to: '/organizer/themes', icon: Palette, permission: 'organizer.library.manage' },
  {
    label: 'Templates',
    to: '/organizer/templates',
    icon: LayoutTemplate,
    permission: 'organizer.library.manage',
  },
];

/** Event-scoped screens (O4–O12) appear when a specific event is open. */
function eventNav(eventId: string): NavItem[] {
  const base = `/organizer/events/${eventId}`;
  return [
    {
      label: 'Overview',
      to: base,
      icon: CalendarRange,
      end: true,
      permission: 'organizer.events.view',
    },
    { label: 'Guests', to: `${base}/guests`, icon: Users, permission: 'organizer.guests.manage' },
    {
      label: 'Invitations',
      to: `${base}/invitations`,
      icon: Mail,
      permission: 'organizer.invitations.send',
    },
    {
      label: 'RSVP tracking',
      to: `${base}/rsvps`,
      icon: ClipboardList,
      permission: 'organizer.rsvps.manage',
    },
    {
      label: 'Attendance responses',
      to: `${base}/attendance`,
      icon: UserCheck,
      permission: 'organizer.rsvps.manage',
    },
    {
      label: 'Check-in',
      to: `${base}/check-in`,
      icon: ScanLine,
      permission: 'organizer.checkin.manage',
    },
    {
      label: 'Reports',
      to: `${base}/reports`,
      icon: ChartColumn,
      permission: 'organizer.reports.view',
    },
    {
      label: 'Theme & template',
      to: `${base}/design`,
      icon: Palette,
      permission: 'organizer.events.manage',
    },
    {
      label: 'Import guests',
      to: `${base}/guests/import`,
      icon: Ticket,
      permission: 'organizer.guests.manage',
    },
  ];
}

export function OrganizerLayout() {
  const { user, role, can } = useAuth();
  const signOut = useAuthStore((s) => s.signOut);
  const navigate = useNavigate();
  const location = useLocation();
  const [signingOut, setSigningOut] = useState(false);

  /*
   * The layout sits above the event routes, so `useParams` would not see :id
   * here. Reading it from the path keeps the event navigation in the sidebar
   * (never buried inside a page) without duplicating a layout per route.
   */
  const match = /^\/organizer\/events\/(\d+)/.exec(location.pathname);
  const items = match ? [...NAV, ...eventNav(match[1])] : NAV;
  const navItems = items.filter((item) => !item.permission || can(item.permission));

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await signOut();
      navigate('/login', { replace: true });
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <AppShell
      title="Organizer"
      navItems={navItems}
      topbarActions={<AnnouncementBell />}
      sidebarHeader={<SidebarBrand subtitle="Organizer workspace" />}
      sidebarFooter={
        <SidebarUserFooter
          name={user?.name ?? 'Organizer'}
          roleLabel={role ? ROLE_LABELS[role] : ''}
          onSignOut={handleSignOut}
          signingOut={signingOut}
        />
      }
    >
      <Outlet />
    </AppShell>
  );
}

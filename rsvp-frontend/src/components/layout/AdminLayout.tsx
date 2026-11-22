import { Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  CalendarRange,
  Tags,
  Palette,
  LayoutTemplate,
  ChartColumn,
  ScrollText,
  Megaphone,
  Settings,
  ShieldCheck,
  BadgeCheck,
} from 'lucide-react';
import { AppShell, SidebarBrand, SidebarUserFooter } from './AppShell';
import { useAuthStore } from '@/stores/authStore';
import { useAuth } from '@/hooks/useAuth';
import { ROLE_LABELS } from '@/types/enums';
import type { NavItem } from './SidebarNav';
import { useState } from 'react';
//
const NAV: NavItem[] = [
  { label: 'Dashboard', to: '/admin/dashboard', icon: LayoutDashboard, permission: 'dashboard.view' },
  { label: 'Users', to: '/admin/users', icon: Users, permission: 'users.view' },
  {
    label: 'Roles & permissions',
    to: '/admin/roles',
    icon: ShieldCheck,
    permission: 'roles.view',
  },
  { label: 'Events', to: '/admin/events', icon: CalendarRange, permission: 'events.view' },
  { label: 'Categories', to: '/admin/categories', icon: Tags, permission: 'categories.manage' },
  { label: 'Themes', to: '/admin/themes', icon: Palette, permission: 'themes.manage' },
  {
    label: 'Templates',
    to: '/admin/templates',
    icon: LayoutTemplate,
    permission: 'templates.manage',
  },
  { label: 'Reports', to: '/admin/reports', icon: ChartColumn, permission: 'reports.view' },
  { label: 'Audit logs', to: '/admin/audit-logs', icon: ScrollText, permission: 'audit.view' },
  {
    label: 'Announcements',
    to: '/admin/announcements',
    icon: Megaphone,
    permission: 'announcements.manage',
  },
  {
    label: 'Organizer applications',
    to: '/admin/organizer-applications',
    icon: BadgeCheck,
    permission: 'organizer.applications.manage',
  },
  { label: 'Settings', to: '/admin/settings', icon: Settings, permission: 'settings.manage' },
];

export function AdminLayout() {
  const { user, role, can } = useAuth();
  const signOut = useAuthStore((s) => s.signOut);
  const navigate = useNavigate();
  const [signingOut, setSigningOut] = useState(false);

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
      title="Administration"
      navItems={NAV.filter((item) => !item.permission || can(item.permission))}
      sidebarHeader={<SidebarBrand subtitle="Admin console" />}
      sidebarFooter={
        <SidebarUserFooter
          name={user?.name ?? 'Administrator'}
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

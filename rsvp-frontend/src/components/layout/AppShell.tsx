import { useEffect, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, LogOut, X } from 'lucide-react';
import { useSidebarStore } from '@/stores/sidebarStore';
import { SidebarNav, type NavItem } from './SidebarNav';
import { Button } from '@/components/ui/Button';
import { cn } from '@/components/ui/cn';
import { APP_NAME } from '@/lib/constants';
import { useAuth } from '@/hooks/useAuth';
import { roleHome } from '@/lib/roleHome';
import { ThemeToggle } from './ThemeToggle';

interface AppShellProps {
  navItems: NavItem[];
  /** Content above the nav list — brand, event card, etc. */
  sidebarHeader?: ReactNode;
  /** Content below the nav list — sign-out, etc. */
  sidebarFooter?: ReactNode;
  topbarExtra?: ReactNode;
  /** Right-hand side of the topbar, usually the user menu. */
  topbarActions?: ReactNode;
  title?: string;
  children: ReactNode;
}

export function AppShell({
  navItems,
  sidebarHeader,
  sidebarFooter,
  topbarExtra,
  topbarActions,
  title,
  children,
}: AppShellProps) {
  const open = useSidebarStore((s) => s.open);
  const close = useSidebarStore((s) => s.close);
  const toggle = useSidebarStore((s) => s.toggle);
  const location = useLocation();

  // Any navigation closes the mobile drawer.
  useEffect(() => {
    close();
  }, [location.pathname, close]);

  // Escape closes the drawer.
  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') close();
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, close]);

  return (
    <div className="min-h-screen bg-bg">
      <a href="#main-content" className="rsvp-skip-link">
        Skip to content
      </a>

      {/* ── Sidebar: permanent rail from lg up ────────────────────── */}
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex w-[272px] flex-col border-r border-line bg-surface',
          'transition-transform duration-200 ease-out lg:translate-x-0',
          open ? 'translate-x-0' : '-translate-x-full',
        )}
        aria-label="Sidebar"
      >
        <div className="flex items-center justify-between gap-2 px-4 pt-4 lg:hidden">
          <span className="font-display font-bold">{APP_NAME}</span>
          <button
            type="button"
            onClick={close}
            aria-label="Close sidebar"
            className="rounded-[var(--radius-sm)] p-1.5 text-muted hover:bg-bg hover:text-ink"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <div className="px-4 pt-3 lg:pt-5">{sidebarHeader}</div>

        <div className="mt-3 flex-1 overflow-y-auto px-3 pb-4">
          <SidebarNav items={navItems} onNavigate={close} />
        </div>

        <div className="border-t border-line px-3 py-3">{sidebarFooter}</div>
      </aside>

      {/* Mobile scrim */}
      {open && (
        <div
          className="fixed inset-0 z-40 lg:hidden"
          style={{ background: 'var(--overlay)' }}
          onClick={close}
          aria-hidden="true"
        />
      )}

      {/* ── Content column ────────────────────────────────────────── */}
      <div className="lg:pl-[272px]">
        <header
          className="sticky top-0 z-30 flex items-center gap-3 border-b border-line px-4 py-3 backdrop-blur"
          style={{ background: 'var(--nav-bg)' }}
        >
          <Button
            variant="ghost"
            size="sm"
            className="lg:hidden"
            onClick={toggle}
            aria-label="Open sidebar"
            aria-expanded={open}
            icon={<Menu size={18} aria-hidden="true" />}
          >
            <span className="sr-only">Menu</span>
          </Button>

          <div className="min-w-0 flex-1">
            {title && <h1 className="truncate font-display text-base font-bold">{title}</h1>}
            {topbarExtra}
          </div>

          {/*
           * The theme switch lives at the upper right of every role's shell, so
           * admin, organizer and guest all get it in the same place. Actions sit
           * to its left and the divider keeps the pair from reading as one
           * crowded control strip.
           */}
          <div className="flex shrink-0 items-center gap-1.5">
            {topbarActions}
            {topbarActions && <span aria-hidden="true" className="mx-0.5 h-5 w-px bg-line" />}
            <ThemeToggle />
          </div>
        </header>

        <main id="main-content" className="mx-auto w-full max-w-[1400px] px-4 py-5 sm:px-6">
          {children}
        </main>
      </div>
    </div>
  );
}

/** Sidebar footer used by the admin/organizer shells. */
export function SidebarUserFooter({
  name,
  roleLabel,
  onSignOut,
  signingOut,
}: {
  name: string;
  roleLabel: string;
  onSignOut: () => void;
  signingOut?: boolean;
}) {
  return (
    <div className="flex flex-col gap-2">
      <div className="rounded-[var(--radius-sm)] bg-bg px-3 py-2">
        <p className="truncate text-sm font-semibold">{name}</p>
        <p className="text-xs text-muted">{roleLabel}</p>
      </div>
      {/*
       * Left-aligned so the button's label starts on the same gutter as the
       * nav icons above (0.75rem wrapper + 0.75rem button padding = 1.5rem).
       * Right-aligning it left a ragged edge next to the full-width card.
       */}
      <div className="flex items-center justify-start gap-1">
        <Button
          variant="ghost"
          size="sm"
          onClick={onSignOut}
          loading={signingOut}
          icon={<LogOut size={15} aria-hidden="true" />}
        >
          Sign out
        </Button>
      </div>
    </div>
  );
}

export function SidebarBrand({ subtitle }: { subtitle: string }) {
  const { role } = useAuth();

  /*
   * The logo is "home" for whoever is signed in. It deliberately does not point
   * at "/" any more, because "/" is now the public website — the brand mark
   * should not drop a signed-in organizer onto the marketing page.
   */
  return (
    <Link
      to={roleHome(role)}
      className="flex items-center gap-2.5 rounded-[var(--radius-sm)] px-1 py-1 hover:bg-bg"
    >
      <span className="grid h-9 w-9 place-items-center rounded-[var(--radius-sm)] bg-primary text-[color:var(--on-accent)] font-display font-bold">
        R
      </span>
      <span>
        <span className="block font-display text-base font-bold leading-tight">{APP_NAME}</span>
        <span className="block text-xs text-muted">{subtitle}</span>
      </span>
    </Link>
  );
}

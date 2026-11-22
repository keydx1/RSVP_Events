import type { ReactNode } from 'react';
import { Link, Navigate, Outlet, useLocation } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { LoadingScreen } from '@/components/ui/LoadingScreen';
import { useAuth } from '@/hooks/useAuth';
import { roleHome } from '@/lib/roleHome';
import type { PermissionName, RoleName } from '@/types/enums';
//
function FullPageLoader({ label }: { label: string }) {
  return <LoadingScreen label={label} />;
}

/** Requires a session; otherwise bounces to /login remembering where we were. */
export function RequireAuth() {
  const { status } = useAuth();
  const location = useLocation();

  if (status === 'idle' || status === 'loading') {
    return <FullPageLoader label="Checking your session…" />;
  }

  if (status !== 'authenticated') {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  return <Outlet />;
}

/** Requires a session with one of the allowed roles. */
export function RequireRole({ allow }: { allow: RoleName[] }) {
  const { status, role, organizer } = useAuth();

  if (status === 'idle' || status === 'loading') {
    return <FullPageLoader label="Checking your permissions…" />;
  }

  if (status !== 'authenticated') {
    return <Navigate to="/login" replace />;
  }

  // Signed in but in the wrong area: send them to their own home instead of a
  // dead end (§4.2.1).
  if (!role || !allow.includes(role)) {
    return <Navigate to={roleHome(role, organizer)} replace />;
  }

  // An expired paid month blocks the workspace until it is renewed.
  if (role === 'organizer' && organizer?.status === 'expired') {
    return <Navigate to="/organizer/renew" replace />;
  }

  return <Outlet />;
}

/**
 * Renders its children only when the session holds the permission. The API
 * enforces the same rule, so this is purely to avoid a dead-end screen.
 */
export function RequirePermission({
  permission,
  children,
}: {
  permission: PermissionName;
  children: ReactNode;
}) {
  const { status, role, organizer, can } = useAuth();

  if (status === 'idle' || status === 'loading') {
    return <FullPageLoader label="Checking your permissions…" />;
  }

  if (status !== 'authenticated') {
    return <Navigate to="/login" replace />;
  }

  if (!can(permission)) {
    return (
      <div className="mx-auto max-w-md py-16 text-center">
        <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-full bg-surface text-muted">
          <ShieldAlert size={22} aria-hidden="true" />
        </div>
        <h1 className="font-display text-2xl font-bold">Access restricted</h1>
        <p className="rsvp-hint mt-2">
          Your role does not include this permission. Ask an administrator to grant it from
          Roles &amp; permissions.
        </p>
        <Link
          to={roleHome(role, organizer)}
          className="mt-5 inline-flex items-center rounded-[var(--radius-sm)] border border-line px-4 py-2.5 text-sm font-semibold hover:border-muted"
        >
          Back to my dashboard
        </Link>
      </div>
    );
  }

  return <>{children}</>;
}

/** Keeps a signed-in user away from /login and /sign-up. */
export function RedirectIfAuthenticated() {
  const { status, role, organizer } = useAuth();

  if (status === 'idle' || status === 'loading') {
    return <FullPageLoader label="Loading…" />;
  }

  if (status === 'authenticated') {
    return <Navigate to={roleHome(role, organizer)} replace />;
  }

  return <Outlet />;
}

/*
 * `/` itself is declared in the router as the sign-in form — the same
 * LoginPage that /login renders, so typing the bare URL opens the app on its
 * login page. A visitor who already holds a session never sees that form:
 * `RedirectIfAuthenticated` above moves them on to `roleHome(role)`. See
 * §4.2.1.
 */

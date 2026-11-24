import type { ReactElement } from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { RedirectIfAuthenticated, RequireAuth, RequirePermission, RequireRole } from './guards';
import { useAuthStore } from '@/stores/authStore';
import { roleArea, roleHome } from '@/lib/roleHome';
import type { RoleName } from '@/types/enums';

function setSession(status: 'idle' | 'loading' | 'authenticated' | 'guest', role: RoleName | null) {
  useAuthStore.setState({ status, role, user: null });
}

beforeEach(() => {
  useAuthStore.setState({ user: null, role: null, permissions: [], organizer: null, status: 'idle' });
});

function renderAt(path: string, element: ReactElement) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        {element}
        <Route path="/login" element={<p>login page</p>} />
        <Route path="/admin/dashboard" element={<p>admin home</p>} />
        <Route path="/organizer/dashboard" element={<p>organizer home</p>} />
        <Route path="/organizer/renew" element={<p>renew page</p>} />
        <Route path="/guest/invitations" element={<p>guest home</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

const adminOnly = (
  <Route element={<RequireRole allow={['admin']} />}>
    <Route path="/admin/dashboard" element={<p>admin area</p>} />
  </Route>
);

describe('roleHome', () => {
  it('sends each role to its own area', () => {
    expect(roleHome('admin')).toBe('/admin/dashboard');
    expect(roleHome('organizer')).toBe('/organizer/dashboard');
    expect(roleHome('guest')).toBe('/guest/invitations');
  });

  it('sends an unknown or missing role to /login', () => {
    expect(roleHome(null)).toBe('/login');
    expect(roleHome(undefined)).toBe('/login');
  });

  it('maps a role onto its area', () => {
    expect(roleArea('admin')).toBe('admin');
    expect(roleArea('organizer')).toBe('organizer');
    expect(roleArea('guest')).toBe('guest');
    expect(roleArea(null)).toBe('guest');
  });
});

describe('RequirePermission', () => {
  const guarded = (
    <Route
      path="/check-in"
      element={
        <RequirePermission permission="organizer.checkin.manage">
          <p>scanner</p>
        </RequirePermission>
      }
    />
  );

  it('lets a session holding the permission through', () => {
    useAuthStore.setState({
      status: 'authenticated',
      role: 'organizer',
      user: null,
      permissions: ['organizer.checkin.manage'],
    });
    renderAt('/check-in', guarded);

    expect(screen.getByText('scanner')).toBeInTheDocument();
  });

  it('shows an access-restricted screen when the permission is missing', () => {
    useAuthStore.setState({
      status: 'authenticated',
      role: 'organizer',
      user: null,
      permissions: ['organizer.dashboard.view'],
    });
    renderAt('/check-in', guarded);

    expect(screen.getByText('Access restricted')).toBeInTheDocument();
    expect(screen.queryByText('scanner')).not.toBeInTheDocument();
  });

  it('sends an anonymous visitor to the login page', () => {
    setSession('guest', null);
    renderAt('/check-in', guarded);

    expect(screen.getByText('login page')).toBeInTheDocument();
  });
});

describe('RequireAuth', () => {
  const protectedRoute = (
    <Route element={<RequireAuth />}>
      <Route path="/admin/dashboard" element={<p>admin area</p>} />
    </Route>
  );

  it('shows a loader while the session is being resolved', () => {
    setSession('loading', null);
    renderAt('/admin/dashboard', protectedRoute);

    expect(screen.getByText('Checking your session…')).toBeInTheDocument();
    expect(screen.queryByText('admin area')).not.toBeInTheDocument();
  });

  it('bounces an anonymous visitor to the login page', () => {
    setSession('guest', null);
    renderAt('/admin/dashboard', protectedRoute);

    expect(screen.getByText('login page')).toBeInTheDocument();
  });

  it('lets an authenticated user through', () => {
    setSession('authenticated', 'guest');
    renderAt('/admin/dashboard', protectedRoute);

    expect(screen.getByText('admin area')).toBeInTheDocument();
  });
});

describe('RequireRole', () => {
  it('lets the matching role into its own area', () => {
    setSession('authenticated', 'admin');
    renderAt('/admin/dashboard', adminOnly);

    expect(screen.getByText('admin area')).toBeInTheDocument();
  });

  it('sends a signed-in user with the wrong role to their own home rather than a dead end', () => {
    setSession('authenticated', 'guest');
    renderAt('/admin/dashboard', adminOnly);

    expect(screen.queryByText('admin area')).not.toBeInTheDocument();
    expect(screen.getByText('guest home')).toBeInTheDocument();
  });

  it('sends an organizer who wanders into the admin area back to the organizer dashboard', () => {
    setSession('authenticated', 'organizer');
    renderAt('/admin/dashboard', adminOnly);

    expect(screen.getByText('organizer home')).toBeInTheDocument();
  });

  it('cuts organizer access the moment the 30-day countdown reaches zero', () => {
    useAuthStore.setState({
      status: 'authenticated',
      role: 'organizer',
      user: null,
      permissions: [],
      organizer: { status: 'active', until: new Date(Date.now() - 1_000).toISOString() },
    });

    renderAt(
      '/organizer/dashboard',
      <Route element={<RequireRole allow={['organizer', 'admin']} />}>
        <Route path="/organizer/dashboard" element={<p>organizer area</p>} />
      </Route>,
    );

    expect(screen.getByText('renew page')).toBeInTheDocument();
    expect(screen.queryByText('organizer area')).not.toBeInTheDocument();
  });

  it('bounces an anonymous visitor to the login page', () => {
    setSession('guest', null);
    renderAt('/admin/dashboard', adminOnly);

    expect(screen.getByText('login page')).toBeInTheDocument();
  });

  it('shows a loader while the session is being resolved', () => {
    setSession('idle', null);
    renderAt('/admin/dashboard', adminOnly);

    expect(screen.getByText('Checking your permissions…')).toBeInTheDocument();
  });
});

describe('unknown URLs (catch-all behind RequireAuth)', () => {
  const catchAll = (
    <Route element={<RequireAuth />}>
      <Route path="*" element={<p>not found</p>} />
    </Route>
  );

  it('sends an anonymous visitor who typed an unknown URL to the login page', () => {
    setSession('guest', null);
    renderAt('/some/random/feature', catchAll);

    expect(screen.getByText('login page')).toBeInTheDocument();
    expect(screen.queryByText('not found')).not.toBeInTheDocument();
  });

  it('shows the not-found page to a signed-in user', () => {
    setSession('authenticated', 'guest');
    renderAt('/some/random/feature', catchAll);

    expect(screen.getByText('not found')).toBeInTheDocument();
  });
});

describe('RedirectIfAuthenticated', () => {
  const authPage = (
    <Route element={<RedirectIfAuthenticated />}>
      <Route path="/login" element={<p>login page</p>} />
    </Route>
  );

  it('shows the form to an anonymous visitor', () => {
    setSession('guest', null);
    renderAt('/login', authPage);

    expect(screen.getByText('login page')).toBeInTheDocument();
  });

  it('sends an already signed-in user away from /login', () => {
    setSession('authenticated', 'organizer');
    renderAt('/login', authPage);

    expect(screen.getByText('organizer home')).toBeInTheDocument();
  });
});

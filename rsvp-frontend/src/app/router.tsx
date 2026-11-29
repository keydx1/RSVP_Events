import { createBrowserRouter, Navigate } from 'react-router-dom';
import { AdminLayout } from '@/components/layout/AdminLayout';
import { OrganizerLayout } from '@/components/layout/OrganizerLayout';
import { GuestLayout } from '@/components/layout/GuestLayout';
import { RedirectIfAuthenticated, RequireAuth, RequirePermission, RequireRole } from './guards';
import { NotFoundPage } from './NotFoundPage';

import { LoginPage } from '@/features/auth/LoginPage';
import { SignUpPage } from '@/features/auth/SignUpPage';
import { ForgotPasswordPage } from '@/features/auth/ForgotPasswordPage';
import { ResetPasswordPage } from '@/features/auth/ResetPasswordPage';
import { OrganizerSignUpPage } from '@/features/organizer/registration/OrganizerSignUpPage';
import { OrganizerPendingPage } from '@/features/organizer/registration/OrganizerPendingPage';
import { OrganizerWelcomePage } from '@/features/organizer/registration/OrganizerWelcomePage';
import { OrganizerRenewPage } from '@/features/organizer/registration/OrganizerRenewPage';

import { AdminDashboardPage } from '@/features/admin/DashboardPage';
import { AdminUsersPage } from '@/features/admin/UsersPage';
import { AdminRolesPage } from '@/features/admin/RolesPage';
import { AdminUserFormPage } from '@/features/admin/UserFormPage';
import { AdminEventsPage } from '@/features/admin/EventsPage';
import { AdminCategoriesPage } from '@/features/admin/CategoriesPage';
import { AdminThemesPage } from '@/features/admin/ThemesPage';
import { AdminTemplatesPage } from '@/features/admin/TemplatesPage';
import { AdminReportsPage } from '@/features/admin/ReportsPage';
import { AdminAuditLogsPage } from '@/features/admin/AuditLogsPage';
import { AdminAnnouncementsPage } from '@/features/admin/AnnouncementsPage';
import { AdminSettingsPage } from '@/features/admin/SettingsPage';
import { AdminOrganizerApplicationsPage } from '@/features/admin/OrganizerApplicationsPage';

import { OrganizerDashboardPage } from '@/features/organizer/DashboardPage';
import { MyEventsPage } from '@/features/organizer/MyEventsPage';
import { EventFormPage } from '@/features/organizer/EventFormPage';
import { EventOverviewPage } from '@/features/organizer/EventOverviewPage';
import { EventDesignPage } from '@/features/organizer/EventDesignPage';
import { TemplateDesignerPage } from '@/features/organizer/TemplateDesignerPage';
import { TemplateCatalogPage } from '@/features/organizer/TemplateCatalogPage';
import { GuestsPage } from '@/features/organizer/GuestsPage';
import { SeatingPage } from '@/features/organizer/SeatingPage';
import { GuestImportPage } from '@/features/organizer/GuestImportPage';
import { InvitationsPage } from '@/features/organizer/InvitationsPage';
import { RsvpTrackingPage } from '@/features/organizer/RsvpTrackingPage';
import { AttendanceResponsesPage } from '@/features/organizer/AttendanceResponsesPage';
import { CheckInPage } from '@/features/organizer/CheckInPage';
import { EventReportsPage } from '@/features/organizer/EventReportsPage';
import { OrganizerThemesPage } from '@/features/organizer/ThemesPage';
import { OrganizerTemplatesPage } from '@/features/organizer/TemplatesPage';
import { NewTemplatePage } from '@/features/organizer/NewTemplatePage';

import { InvitationPage } from '@/features/guest/InvitationPage';
import { RsvpFormPage } from '@/features/guest/RsvpFormPage';
import { ConfirmationPage } from '@/features/guest/ConfirmationPage';
import { ManageRsvpPage } from '@/features/guest/ManageRsvpPage';
import { TicketPage } from '@/features/guest/TicketPage';
import { EventDetailsPage } from '@/features/guest/EventDetailsPage';
import { FeedbackPage } from '@/features/guest/FeedbackPage';
import { MyInvitationsPage } from '@/features/guest/MyInvitationsPage';
import { PublicEventPage } from '@/features/guest/PublicEventPage';

export const router = createBrowserRouter([
  // ── Public auth routes ───────────────────────────────────────────
  // The app opens on the sign-in form: both "/" and "/login" render the same
  // LoginPage, so typing the bare URL shows the form immediately without a
  // redirect (and the form is what a deep link to /login lands on too).
  // A visitor who already holds a session never sees it —
  // RedirectIfAuthenticated sends them on to their own area (§4.2.1).
  {
    element: <RedirectIfAuthenticated />,
    children: [
      { path: '/', element: <LoginPage /> },
      { path: '/login', element: <LoginPage /> },
      { path: '/sign-up', element: <SignUpPage /> },
    ],
  },
  // Organizer registration also opens for a signed-in guest: the screen reuses
  // the session account, so the button never asks for the email a second time.
  { path: '/sign-up/organizer', element: <OrganizerSignUpPage /> },
  // An unpaid application has no session and no role. The status page is keyed
  // by the application token, so the GCash step still works after a refresh.
  { path: '/organizer/pending', element: <OrganizerPendingPage /> },
  // A verified receipt lands here before the workspace: the congratulations
  // screen celebrates the new organizer role and then opens the dashboard.
  { path: '/organizer/welcome', element: <OrganizerWelcomePage /> },
  { path: '/forgot-password', element: <ForgotPasswordPage /> },
  { path: '/reset-password', element: <ResetPasswordPage /> },

  // ── ADMIN (A1–A12) ───────────────────────────────────────────────
  {
    element: <RequireRole allow={['admin']} />,
    children: [
      {
        path: '/admin',
        element: <AdminLayout />,
        children: [
          { index: true, element: <Navigate to="/admin/dashboard" replace /> },
          { path: 'dashboard', element: <AdminDashboardPage /> },
          { path: 'users', element: <AdminUsersPage /> },
          {
            path: 'roles',
            element: (
              <RequirePermission permission="roles.view">
                <AdminRolesPage />
              </RequirePermission>
            ),
          },
          { path: 'users/new', element: <AdminUserFormPage /> },
          { path: 'users/:id/edit', element: <AdminUserFormPage /> },
          { path: 'events', element: <AdminEventsPage /> },
          { path: 'categories', element: <AdminCategoriesPage /> },
          { path: 'themes', element: <AdminThemesPage /> },
          { path: 'templates', element: <AdminTemplatesPage /> },
          { path: 'reports', element: <AdminReportsPage /> },
          { path: 'audit-logs', element: <AdminAuditLogsPage /> },
          { path: 'announcements', element: <AdminAnnouncementsPage /> },
          {
            path: 'organizer-applications',
            element: (
              <RequirePermission permission="organizer.applications.manage">
                <AdminOrganizerApplicationsPage />
              </RequirePermission>
            ),
          },
          { path: 'settings', element: <AdminSettingsPage /> },
        ],
      },
    ],
  },

  // ── ORGANIZER (O1–O12) ───────────────────────────────────────────
  {
    element: <RequireRole allow={['organizer', 'admin']} />,
    children: [
      {
        path: '/organizer',
        element: <OrganizerLayout />,
        children: [
          { index: true, element: <Navigate to="/organizer/dashboard" replace /> },
          {
            path: 'dashboard',
            element: (
              <RequirePermission permission="organizer.dashboard.view">
                <OrganizerDashboardPage />
              </RequirePermission>
            ),
          },
          {
            path: 'events',
            element: (
              <RequirePermission permission="organizer.events.view">
                <MyEventsPage />
              </RequirePermission>
            ),
          },
          {
            path: 'events/new',
            element: (
              <RequirePermission permission="organizer.events.manage">
                <EventFormPage />
              </RequirePermission>
            ),
          },
          {
            path: 'events/:id',
            element: (
              <RequirePermission permission="organizer.events.view">
                <EventOverviewPage />
              </RequirePermission>
            ),
          },
          {
            path: 'events/:id/edit',
            element: (
              <RequirePermission permission="organizer.events.manage">
                <EventFormPage />
              </RequirePermission>
            ),
          },
          {
            path: 'events/:id/design',
            element: (
              <RequirePermission permission="organizer.events.manage">
                <EventDesignPage />
              </RequirePermission>
            ),
          },
          {
            path: 'events/:id/invitation',
            element: (
              <RequirePermission permission="organizer.events.manage">
                <TemplateDesignerPage />
              </RequirePermission>
            ),
          },
          {
            path: 'events/:id/guests',
            element: (
              <RequirePermission permission="organizer.guests.manage">
                <GuestsPage />
              </RequirePermission>
            ),
          },
          {
            path: 'events/:id/seating',
            element: (
              <RequirePermission permission="organizer.guests.manage">
                <SeatingPage />
              </RequirePermission>
            ),
          },
          {
            path: 'events/:id/guests/import',
            element: (
              <RequirePermission permission="organizer.guests.manage">
                <GuestImportPage />
              </RequirePermission>
            ),
          },
          {
            path: 'events/:id/invitations',
            element: (
              <RequirePermission permission="organizer.invitations.send">
                <InvitationsPage />
              </RequirePermission>
            ),
          },
          {
            path: 'events/:id/rsvps',
            element: (
              <RequirePermission permission="organizer.rsvps.manage">
                <RsvpTrackingPage />
              </RequirePermission>
            ),
          },
          {
            path: 'events/:id/attendance',
            element: (
              <RequirePermission permission="organizer.rsvps.manage">
                <AttendanceResponsesPage />
              </RequirePermission>
            ),
          },
          {
            path: 'events/:id/check-in',
            element: (
              <RequirePermission permission="organizer.checkin.manage">
                <CheckInPage />
              </RequirePermission>
            ),
          },
          {
            path: 'events/:id/reports',
            element: (
              <RequirePermission permission="organizer.reports.view">
                <EventReportsPage />
              </RequirePermission>
            ),
          },
          {
            path: 'themes',
            element: (
              <RequirePermission permission="organizer.library.manage">
                <OrganizerThemesPage />
              </RequirePermission>
            ),
          },
          {
            path: 'templates',
            element: (
              <RequirePermission permission="organizer.library.manage">
                <OrganizerTemplatesPage />
              </RequirePermission>
            ),
          },
          {
            path: 'templates/catalog',
            element: (
              <RequirePermission permission="organizer.library.manage">
                <TemplateCatalogPage />
              </RequirePermission>
            ),
          },
          // The builder is its own page; it must sit before the :presetId route.
          {
            path: 'templates/new',
            element: (
              <RequirePermission permission="organizer.library.manage">
                <NewTemplatePage />
              </RequirePermission>
            ),
          },
          // Every catalog and ready-made design opens in the editable designer.
          {
            path: 'templates/:presetId',
            element: (
              <RequirePermission permission="organizer.library.manage">
                <TemplateDesignerPage />
              </RequirePermission>
            ),
          },
        ],
      },
    ],
  },

  // The organizer's share link is genuinely public: no session required.
  { path: '/guest/public/:slug', element: <PublicEventPage /> },

  // ── GUEST PORTAL (G1–G7) — every feature lives in the sidebar ────
  // A personal invitation link is the credential: the opaque token is enough,
  // so these routes are public. Guests open the link from their message and
  // can RSVP without creating an account.
  {
    path: '/guest/:token',
    element: <GuestLayout />,
    children: [
      { index: true, element: <Navigate to="invitation" replace /> },
      { path: 'invitation', element: <InvitationPage /> },
      { path: 'rsvp', element: <RsvpFormPage /> },
      { path: 'confirmation', element: <ConfirmationPage /> },
      { path: 'manage', element: <ManageRsvpPage /> },
      { path: 'ticket', element: <TicketPage /> },
      { path: 'details', element: <EventDetailsPage /> },
      { path: 'feedback', element: <FeedbackPage /> },
    ],
  },

  // The guest account list needs a session (it reads the signed-in user's own
  // invitations); the token pages above do not.
  {
    element: <RequireAuth />,
    children: [
      {
        path: '/guest',
        element: <GuestLayout />,
        children: [
          { index: true, element: <Navigate to="/guest/invitations" replace /> },
          { path: 'invitations', element: <MyInvitationsPage /> },
        ],
      },
      // Authenticated guests may still land on the list view above; this keeps
      // the guard available for future account-only guest screens.
      { path: '/account', element: <Navigate to="/guest/invitations" replace /> },

      // Organizer registration is a state machine of its own: the applicant is
      // a guest until a verified GCash payment activates the role, so these
      // pages require a session but not the organizer role.
      { path: '/organizer/renew', element: <OrganizerRenewPage /> },
    ],
  },

  // Anything else is only shown to a signed-in user. An anonymous visitor who
  // types an unknown URL lands on the login page instead of a public 404, so
  // every feature URL is behind the same session wall (§4.2.1).
  {
    element: <RequireAuth />,
    children: [{ path: '*', element: <NotFoundPage /> }],
  },
]);

import { Navigate, useNavigate } from 'react-router-dom';
import { BadgeCheck, CalendarPlus, LayoutDashboard, PartyPopper } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Confetti } from '@/components/ui/Confetti';
import { LoadingScreen } from '@/components/ui/LoadingScreen';
import { useAuth } from '@/hooks/useAuth';
import { formatDateTime } from '@/lib/formatters';
import { roleHome } from '@/lib/roleHome';

/**
 * The moment between paying and working: a verified GCash receipt turns the
 * account into an organizer, and this screen congratulates them before the
 * dashboard opens. Nothing here is required — the dashboard stays one click
 * away for anyone who refreshes past it.
 */
export function OrganizerWelcomePage() {
  const navigate = useNavigate();
  const { status, role, organizer, user } = useAuth();

  if (status === 'idle' || status === 'loading') {
    return <LoadingScreen label="Opening your organizer access…" />;
  }

  if (status !== 'authenticated') {
    return <Navigate to="/login" replace />;
  }

  if (role !== 'organizer' && role !== 'admin') {
    return <Navigate to={roleHome(role, organizer)} replace />;
  }

  return (
    <div className="relative grid min-h-dvh place-items-center overflow-hidden bg-bg px-4 py-10">
      <Confetti className="fixed inset-0" />

      <Card className="relative w-full max-w-lg p-6 text-center sm:p-8">
        <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-primary-tint text-primary-strong">
          <PartyPopper size={30} aria-hidden="true" />
        </span>

        <h1 className="mt-4 font-display text-3xl font-extrabold sm:text-4xl">Congratulations!</h1>

        <p className="mt-2 text-sm text-muted">
          {user?.name ? `${user.name}, your` : 'Your'} GCash payment is verified. You are now an
          organizer — create events, invite guests and track every RSVP from one workspace.
        </p>

        {organizer?.until && (
          <p className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-primary-tint px-3 py-1 text-xs font-semibold text-primary-strong">
            <BadgeCheck size={14} aria-hidden="true" />
            Access active until {formatDateTime(organizer.until)}
          </p>
        )}

        <div className="mt-6 grid gap-2">
          <Button
            onClick={() => navigate('/organizer/dashboard', { replace: true })}
            icon={<LayoutDashboard size={16} aria-hidden="true" />}
          >
            Enter your organizer dashboard
          </Button>
          <Button
            variant="secondary"
            onClick={() => navigate('/organizer/events/new', { replace: true })}
            icon={<CalendarPlus size={16} aria-hidden="true" />}
          >
            Create your first event
          </Button>
        </div>
      </Card>
    </div>
  );
}

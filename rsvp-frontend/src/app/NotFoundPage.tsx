import { Link, useNavigate } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useAuth } from '@/hooks/useAuth';
import { roleHome } from '@/lib/roleHome';

export function NotFoundPage() {
  const { role } = useAuth();
  const navigate = useNavigate();

  return (
    <div className="grid min-h-screen place-items-center bg-bg px-4">
      <div className="rsvp-card w-full max-w-md p-6 text-center">
        <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-full bg-surface text-muted">
          <Compass size={22} aria-hidden="true" />
        </div>
        <h1 className="font-display text-2xl font-bold">Page not found</h1>
        <p className="rsvp-hint mt-2">
          The page you were looking for does not exist or has been moved.
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          <Button onClick={() => navigate(roleHome(role))}>Go to my dashboard</Button>
          <Link
            to="/login"
            className="inline-flex items-center rounded-[var(--radius-sm)] border border-line px-4 py-2.5 text-sm font-semibold hover:border-muted"
          >
            Sign in
          </Link>
        </div>
      </div>
    </div>
  );
}

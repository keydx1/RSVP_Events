import { Link } from 'react-router-dom';
import { AuthShell } from './AuthShell';
import { useAuthCopy } from './authCopy';
import { LoginForm } from './LoginForm';
import { LinkButton } from '@/components/ui/Button';
//login
/**
 * §4.4 — the full-page sign-in. The form itself lives in `LoginForm` so the
 * website's sign-in dialog renders exactly the same fields.
 *
 * The second action sits in the card, below a rule, in the style of the
 * familiar social sign-in screen: signing in stays the one loud button and
 * creating an account is the quiet alternative right underneath it.
 */
export function LoginPage() {
  const copy = useAuthCopy();

  return (
    <AuthShell
      title={copy.signInTitle}
      subtitle={copy.signInSubtitle}
      cardAction={
        <div className="space-y-3">
          <LinkButton to="/sign-up" variant="secondary" size="lg" fullWidth className="font-semibold">
            {copy.createAccount}
          </LinkButton>

          <p className="text-center text-sm text-muted">
            {copy.organizerCta}{' '}
            <Link to="/sign-up/organizer" className="rsvp-link font-semibold">
              {copy.organizerCtaLink}
            </Link>{' '}
            <span className="text-xs">({copy.organizerPrice})</span>
          </p>
        </div>
      }
    >
      <LoginForm />
    </AuthShell>
  );
}

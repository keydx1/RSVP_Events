import { Link } from 'react-router-dom';
import { AuthShell } from './AuthShell';
import { LoginForm } from './LoginForm';
//login
/**
 * §4.4 — the full-page sign-in. The form itself lives in `LoginForm` so the
 * website's sign-in dialog renders exactly the same fields.
 */
export function LoginPage() {
  return (
    <AuthShell
      title="Welcome back"
      subtitle="Sign in with your Gmail address to pick up where you left off."
      footer={
        <>
          <p>
            New here?{' '}
            <Link to="/sign-up" className="rsvp-link font-semibold">
              Create an account
            </Link>
          </p>
        </>
      }
    >
      <LoginForm />
    </AuthShell>
  );
}

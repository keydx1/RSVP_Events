import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertTriangle, BadgeCheck } from 'lucide-react';
import { AuthShell } from '@/features/auth/AuthShell';
import { BackLink } from '@/components/ui/BackLink';
import { AccountStep, type AccountValues } from './AccountStep';
import { RequirementsStep, type RequirementsValues } from './RequirementsStep';
import { PaymentStep } from './PaymentStep';
import { toApiError } from '@/api/client';
import { createOrganizerApplication } from '@/api/organizerRegistration';
import { useAuthStore } from '@/stores/authStore';
import { GMAIL_RE, isStrongPassword, namesMatch } from '@/lib/validators';
import type { OrganizerApplicationPayload, OrganizerApplicationState } from '@/types/organizer';

const PHONE_RE = /^(09|\+639)\d{9}$/;
const STEPS = ['Account', 'Requirements', 'Payment'] as const;

const EMPTY_ACCOUNT: AccountValues = {
  name: '',
  email: '',
  phone: '',
  password: '',
  password_confirmation: '',
};

const EMPTY_REQUIREMENTS: RequirementsValues = {
  organization_name: '',
  event_types: [],
  valid_id_name: '',
  valid_id: null,
  terms: false,
};

export function OrganizerSignUpPage() {
  const navigate = useNavigate();
  const bootstrap = useAuthStore((state) => state.bootstrap);

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [account, setAccount] = useState<AccountValues>(EMPTY_ACCOUNT);
  const [requirements, setRequirements] = useState<RequirementsValues>(EMPTY_REQUIREMENTS);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [application, setApplication] = useState<OrganizerApplicationPayload | null>(null);

  function validateAccount(): boolean {
    const next: Record<string, string> = {};
    const email = account.email.trim().toLowerCase();

    if (account.name.trim().length < 2) next.name = 'Please enter your full name.';
    if (!GMAIL_RE.test(email) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      next.email = 'Use a valid @gmail.com email address.';
    }
    if (!PHONE_RE.test(account.phone.trim())) {
      next.phone = 'Enter an active mobile number (09XXXXXXXXX).';
    }
    if (!isStrongPassword(account.password)) {
      next.password = 'Use 10+ characters with upper/lower case, a number and a symbol.';
    }
    if (account.password !== account.password_confirmation) {
      next.password_confirmation = 'Passwords do not match.';
    }

    setErrors(next);
    return Object.keys(next).length === 0;
  }

  function validateRequirements(): boolean {
    const next: Record<string, string> = {};

    if (requirements.organization_name.trim().length < 2) {
      next.organization_name = 'Enter your organization or business name.';
    }
    if (requirements.valid_id_name.trim().length < 2) {
      next.valid_id_name = 'Enter the full name printed on your valid ID.';
    } else if (!namesMatch(account.name, requirements.valid_id_name)) {
      next.valid_id_name = 'This must match the full name you entered above.';
    }
    if (requirements.event_types.length === 0) {
      next.event_types = 'Choose at least one event type.';
    }
    if (!requirements.valid_id) next.valid_id = 'Upload one valid government ID.';
    if (requirements.valid_id && requirements.valid_id.size > 5 * 1024 * 1024) {
      next.valid_id = 'The ID image must be 5 MB or smaller.';
    }
    if (!requirements.terms) next.terms = 'Please accept the Terms of Service and Privacy Policy.';

    setErrors(next);
    return Object.keys(next).length === 0;
  }

  async function submitApplication() {
    setFormError(null);
    if (!validateRequirements() || !requirements.valid_id) return;

    setSubmitting(true);
    try {
      const created = await createOrganizerApplication({
        name: account.name.trim(),
        email: account.email.trim().toLowerCase(),
        password: account.password,
        password_confirmation: account.password_confirmation,
        phone: account.phone.trim(),
        organization_name: requirements.organization_name.trim(),
        event_types: requirements.event_types,
        valid_id_name: requirements.valid_id_name.trim(),
        valid_id: requirements.valid_id,
        terms: requirements.terms,
      });

      sessionStorage.setItem('organizer_application_token', created.application_token);

      setApplication(created);
      setStep(3);
    } catch (error) {
      const apiError = toApiError(error);
      const next: Record<string, string> = {};

      for (const [field, messages] of Object.entries(apiError.errors)) {
        next[field.split('.')[0]] = messages[0];
      }

      setErrors(next);

      // Account field errors belong on step 1.
      if (['name', 'email', 'phone', 'password', 'password_confirmation'].some((key) => next[key])) {
        setStep(1);
      }

      setFormError(Object.keys(next).length ? null : apiError.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function completed(state: OrganizerApplicationState) {
    if (!application) return;

    // The account was created and signed in; refresh the store so the new
    // organizer role and access window are visible to the route guards.
    await bootstrap();

    // A submitted receipt activates access immediately, so go straight to
    // the workspace instead of a pending screen.
    if (state.status === 'paid') {
      sessionStorage.removeItem('organizer_application_token');
      navigate('/organizer/dashboard', { replace: true });
      return;
    }

    sessionStorage.setItem('organizer_application_token', application.application_token);
    navigate(`/organizer/pending?token=${application.application_token}`, { replace: true });
  }

  const title =
    step === 1 ? 'Become an organizer' : step === 2 ? 'Your organizer details' : 'Pay with GCash';
  const subtitle =
    step === 1
      ? 'Create your account, then complete a ₱1 GCash payment for 30 days of organizer access.'
      : step === 2
        ? 'Tell guests what you host. Your ID stays private and is never shown to guests.'
        : 'Pay exactly ₱1.00, then upload the GCash receipt. Access activates instantly.';

  return (
    <AuthShell
      title={title}
      subtitle={subtitle}
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" className="rsvp-link font-semibold">
            Sign in
          </Link>
        </>
      }
    >
      <div className="mb-4 flex justify-end">
        <BackLink to="/login">Back to sign in</BackLink>
      </div>

      <div className="mb-5 flex items-center justify-between gap-1" aria-label="Registration steps">
        {STEPS.map((label, index) => {
          const number = (index + 1) as 1 | 2 | 3;
          const active = step === number;
          const done = step > number;

          return (
            <div key={label} className="flex flex-1 items-center gap-1.5">
              <span
                className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs font-bold ${
                  active || done
                    ? 'bg-primary text-[color:var(--on-accent)]'
                    : 'border border-line bg-surface text-muted'
                }`}
                aria-current={active ? 'step' : undefined}
              >
                {done ? <BadgeCheck size={14} aria-hidden="true" /> : number}
              </span>
              <span className={`text-xs font-semibold ${active ? 'text-ink' : 'text-muted'}`}>
                {label}
              </span>
            </div>
          );
        })}
      </div>

      {formError && (
        <div
          role="alert"
          className="mb-4 flex items-start gap-2 rounded-[var(--radius-sm)] bg-danger-bg p-3 text-sm text-danger"
        >
          <AlertTriangle size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
          <span>{formError}</span>
        </div>
      )}

      {step === 1 && (
        <AccountStep
          values={account}
          errors={errors}
          onChange={(patch) => setAccount((current) => ({ ...current, ...patch }))}
          onNext={() => {
            if (validateAccount()) {
              setErrors({});
              setStep(2);
            }
          }}
        />
      )}

      {step === 2 && (
        <RequirementsStep
          values={requirements}
          errors={errors}
          fullName={account.name}
          onChange={(patch) => setRequirements((current) => ({ ...current, ...patch }))}
          onBack={() => {
            setErrors({});
            setStep(1);
          }}
          onSubmit={() => void submitApplication()}
          submitting={submitting}
        />
      )}

      {step === 3 && application && (
        <PaymentStep
          token={application.application_token}
          payment={application.payment}
          onSubmitted={(state) => void completed(state)}
        />
      )}
    </AuthShell>
  );
}

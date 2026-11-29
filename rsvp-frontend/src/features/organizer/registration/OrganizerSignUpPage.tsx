import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertTriangle, BadgeCheck } from 'lucide-react';
import { AuthShell } from '@/features/auth/AuthShell';
import { LoadingScreen } from '@/components/ui/LoadingScreen';
import { AccountStep, type AccountValues } from './AccountStep';
import { RequirementsStep, type RequirementsValues } from './RequirementsStep';
import { PaymentStep } from './PaymentStep';
import { toApiError } from '@/api/client';
import {
  createMyOrganizerApplication,
  createOrganizerApplication,
  fetchMyOrganizerApplication,
  fetchOrganizerApplication,
} from '@/api/organizerRegistration';
import { useAuth } from '@/hooks/useAuth';
import { useAuthStore } from '@/stores/authStore';
import { roleHome } from '@/lib/roleHome';
import { verifyGovernmentId } from '@/lib/imageVerification';
import { GMAIL_RE, isStrongPassword, namesMatch } from '@/lib/validators';
import type { OrganizerApplicationPayload, OrganizerApplicationState } from '@/types/organizer';

const PHONE_RE = /^(09|\+639)\d{9}$/;
const ALL_STEPS = ['Account', 'Requirements', 'Payment'] as const;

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
  phone: '',
  valid_id_name: '',
  valid_id: null,
  terms: false,
};

export function OrganizerSignUpPage() {
  const navigate = useNavigate();
  const bootstrap = useAuthStore((state) => state.bootstrap);
  const { user, role, status, organizer } = useAuth();

  // A signed-in guest already owns the account this application needs: the
  // form opens on the organizer details and never asks for the email again.
  const skipAccount = status === 'authenticated' && role === 'guest';

  const [step, setStep] = useState<1 | 2 | 3>(skipAccount ? 2 : 1);
  const [account, setAccount] = useState<AccountValues>(EMPTY_ACCOUNT);
  const [requirements, setRequirements] = useState<RequirementsValues>(EMPTY_REQUIREMENTS);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [application, setApplication] = useState<OrganizerApplicationPayload | null>(null);
  // The first paint waits for the existing-application check: an unfinished
  // application must never ask for the valid ID and GCash receipt again.
  const [resumeChecked, setResumeChecked] = useState(false);

  useEffect(() => {
    if (!skipAccount || !user) return;

    setAccount({
      name: user.name,
      email: user.email,
      phone: user.phone ?? '',
      password: '',
      password_confirmation: '',
    });

    if (user.phone) {
      setRequirements((current) =>
        current.phone ? current : { ...current, phone: user.phone ?? '' },
      );
    }
  }, [skipAccount, user]);

  // Organizers and admins already have an area; renewal lives elsewhere.
  useEffect(() => {
    if (status === 'authenticated' && role && role !== 'guest') {
      navigate(roleHome(role, organizer), { replace: true });
    }
  }, [status, role, organizer, navigate]);

  // An unpaid application creates no session and no role, so a refresh lands
  // here signed out. A stored token resumes the GCash step the applicant had
  // not finished. A signed-in guest is checked on the server too, because the
  // token is gone after signing in on another tab or opening a new one — the
  // valid ID already on file must never be uploaded a second time.
  useEffect(() => {
    if (status === 'idle' || status === 'loading') return;

    const token = sessionStorage.getItem('organizer_application_token');
    const signedInGuest = status === 'authenticated' && role === 'guest';

    if (!token && !signedInGuest) {
      setResumeChecked(true);
      return;
    }

    let cancelled = false;

    void (async () => {
      try {
        const state = token
          ? await fetchOrganizerApplication(token)
          : await fetchMyOrganizerApplication();

        if (cancelled) return;

        if (state.application_token) {
          sessionStorage.setItem('organizer_application_token', state.application_token);
        }

        if (state.status === 'payment_pending' && state.application_token) {
          setApplication({
            application_token: state.application_token,
            status: state.status,
            payment: state.payment,
          });
          setStep(3);
          return;
        }

        // Paid and expired applications have their own status screen, and a
        // token visitor never sees the account form again. A rejected month
        // lets a signed-in guest start a fresh application from this form.
        const needsStatusPage =
          state.status !== 'none' && (state.status !== 'rejected' || !signedInGuest);

        if (state.application_token && needsStatusPage) {
          navigate(`/organizer/pending?token=${encodeURIComponent(state.application_token)}`, {
            replace: true,
          });
        }
      } catch {
        sessionStorage.removeItem('organizer_application_token');
      } finally {
        if (!cancelled) setResumeChecked(true);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [status, role, navigate]);

  if (status === 'idle' || status === 'loading') {
    return <LoadingScreen label="Checking your session…" />;
  }

  if (status === 'authenticated' && role !== 'guest') {
    return <LoadingScreen label="Taking you to your dashboard…" />;
  }

  if (!resumeChecked) {
    return <LoadingScreen label="Restoring your application…" />;
  }

  // The session resolves after the first paint on a hard refresh, so the
  // visible step follows the account state instead of the stored one.
  const currentStep = skipAccount && step === 1 ? 2 : step;

  const applicant: AccountValues = skipAccount
    ? {
        name: user?.name ?? '',
        email: user?.email ?? '',
        phone: user?.phone ?? '',
        password: '',
        password_confirmation: '',
      }
    : account;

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

    if (skipAccount && !PHONE_RE.test(requirements.phone.trim())) {
      next.phone = 'Enter the mobile number you use for GCash (09XXXXXXXXX).';
    }
    if (requirements.organization_name.trim().length < 2) {
      next.organization_name = 'Enter your organization or business name.';
    }
    if (requirements.valid_id_name.trim().length < 2) {
      next.valid_id_name = 'Enter the full name printed on your valid ID.';
    } else if (!namesMatch(applicant.name, requirements.valid_id_name)) {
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
    if (!validateRequirements()) return;

    const validId = requirements.valid_id;
    if (!validId) return;

    setSubmitting(true);
    try {
      // Read the picture before creating the account: an image that is not a
      // readable government ID in the applicant's name is rejected outright.
      let idCheck;
      try {
        idCheck = await verifyGovernmentId(validId, applicant.name);
      } catch {
        setErrors({
          valid_id:
            'We could not read this image. Check your connection and upload a clear photo of your government ID.',
        });
        return;
      }

      if (!idCheck.ok) {
        setErrors({ valid_id: idCheck.error });
        return;
      }

      const created = skipAccount
        ? await createMyOrganizerApplication({
            phone: requirements.phone.trim(),
            organization_name: requirements.organization_name.trim(),
            event_types: requirements.event_types,
            valid_id_name: requirements.valid_id_name.trim(),
            valid_id: validId,
            terms: requirements.terms,
          })
        : await createOrganizerApplication({
            name: account.name.trim(),
            email: account.email.trim().toLowerCase(),
            password: account.password,
            password_confirmation: account.password_confirmation,
            phone: account.phone.trim(),
            organization_name: requirements.organization_name.trim(),
            event_types: requirements.event_types,
            valid_id_name: requirements.valid_id_name.trim(),
            valid_id: validId,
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

      if (skipAccount) {
        // There is no account step to send the signed-in applicant back to;
        // an existing open application is shown as the page error instead.
        const { email, ...fieldErrors } = next;
        setErrors(fieldErrors);
        setFormError(email ?? (Object.keys(fieldErrors).length ? null : apiError.message));
        return;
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

    // A submitted receipt activates access immediately: celebrate the new
    // organizer role first, then open the workspace from that screen.
    if (state.status === 'paid') {
      sessionStorage.removeItem('organizer_application_token');
      navigate('/organizer/welcome', { replace: true });
      return;
    }

    sessionStorage.setItem('organizer_application_token', application.application_token);
    navigate(`/organizer/pending?token=${application.application_token}`, { replace: true });
  }

  const steps = skipAccount ? ALL_STEPS.slice(1) : ALL_STEPS;

  const title =
    currentStep === 1
      ? 'Become an organizer'
      : currentStep === 2
        ? 'Your organizer details'
        : 'Pay with GCash';
  const subtitle =
    currentStep === 1
      ? 'Create your account, then complete a ₱200 GCash payment for 30 days of organizer access.'
      : currentStep === 2
        ? 'Tell guests what you host. Your ID stays private and is never shown to guests.'
        : 'Pay exactly ₱200.00, then upload the GCash receipt. Access activates instantly.';

  return (
    <AuthShell
      title={title}
      subtitle={subtitle}
      footer={
        skipAccount ? (
          <>
            Signed in as {user?.email}.{' '}
            <Link to="/guest/invitations" className="rsvp-link font-semibold">
              Back to my invitations
            </Link>
          </>
        ) : (
          <>
            Already have an account?{' '}
            <Link to="/login" className="rsvp-link font-semibold">
              Sign in
            </Link>
          </>
        )
      }
    >
      <div className="mb-5 flex items-center justify-between gap-1" aria-label="Registration steps">
        {steps.map((label, index) => {
          const number = (skipAccount ? index + 2 : index + 1) as 1 | 2 | 3;
          const active = currentStep === number;
          const done = currentStep > number;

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

      {currentStep === 1 && !skipAccount && (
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

      {currentStep === 2 && (
        <RequirementsStep
          values={requirements}
          errors={errors}
          fullName={applicant.name}
          showPhone={skipAccount}
          onChange={(patch) => setRequirements((current) => ({ ...current, ...patch }))}
          onBack={() => {
            if (skipAccount) {
              navigate('/guest/invitations');
              return;
            }

            setErrors({});
            setStep(1);
          }}
          onSubmit={() => void submitApplication()}
          submitting={submitting}
        />
      )}

      {currentStep === 3 && application && (
        <PaymentStep
          token={application.application_token}
          payment={application.payment}
          onSubmitted={(state) => void completed(state)}
        />
      )}
    </AuthShell>
  );
}

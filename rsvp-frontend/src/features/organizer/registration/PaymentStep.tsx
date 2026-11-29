import { useState } from 'react';
import { AlertTriangle, CheckCircle2, ExternalLink, XCircle } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button, ExternalLinkButton } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { Input } from '@/components/ui/Input';
import { Checkbox } from '@/components/ui/Checkbox';
import { toApiError } from '@/api/client';
import {
  startOrganizerCheckout,
  uploadOrganizerProof,
} from '@/api/organizerRegistration';
import { verifyGcashReceipt } from '@/lib/imageVerification';
import { toast } from '@/stores/toastStore';
import type { OrganizerApplicationState, OrganizerPaymentConfig } from '@/types/organizer';

const PHONE_RE = /^(09|\+639)\d{9}$/;

const ACCEPTED = [
  'Original GCash receipt screenshot ("Send Money" / "Express Send")',
  'Amount exactly ₱200.00 and recipient 09270377666',
  'A reference number that matches the receipt screenshot',
  'Status Completed / Successful with a recent date and time',
];

const REJECTED = [
  'Maya, GrabPay, bank transfer or QR Ph receipts',
  'GCash payments still Pending or Processing',
  'A reference number that is not printed on the screenshot',
  'A different amount, recipient number or account name',
  'Blurred, cropped or edited screenshots',
  'A reference or screenshot already used on another application',
];

export function PaymentStep({
  token,
  payment,
  onSubmitted,
  submitLabel = 'Submit GCash receipt',
}: {
  token: string;
  payment: OrganizerPaymentConfig;
  onSubmitted: (state: OrganizerApplicationState) => void;
  submitLabel?: string;
}) {
  const [reference, setReference] = useState('');
  const [sender, setSender] = useState('');
  const [proof, setProof] = useState<File | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState('');
  const [checkoutUrl, setCheckoutUrl] = useState<string | null>(payment.checkout_url ?? null);
  const [startingCheckout, setStartingCheckout] = useState(false);

  const amount = `₱${(payment.amount / 100).toFixed(2)}`;

  function validate(): boolean {
    const next: Record<string, string> = {};

    if (!/^\d{13,20}$/.test(reference)) next.gcash_reference = 'Enter the 13–20 digit GCash reference number.';
    if (!PHONE_RE.test(sender)) next.gcash_sender_number = 'Enter the GCash receiver number (09XXXXXXXXX).';
    if (!proof) next.proof = 'Upload the GCash receipt screenshot.';
    if (proof && proof.size > 5 * 1024 * 1024) next.proof = 'The screenshot must be 5 MB or smaller.';
    if (!confirmed) next.recipient_confirmed = 'Confirm the recipient and the exact amount.';

    setErrors(next);
    return Object.keys(next).length === 0;
  }

  async function submit() {
    setFormError(null);
    if (!validate() || !proof) return;

    setSubmitting(true);
    setStatus('Checking your GCash receipt…');
    try {
      // The screenshot itself must be a GCash receipt and must print the
      // reference that was typed, so a non-GCash receipt or a made-up
      // reference is rejected before anything reaches the server.
      let check;
      try {
        check = await verifyGcashReceipt(proof, {
          reference,
          amountCentavos: payment.amount,
        });
      } catch {
        setErrors({
          proof:
            'We could not read this screenshot. Check your connection and upload a clear GCash receipt image.',
        });
        return;
      }

      if (!check.ok) {
        setErrors({ proof: check.error });
        return;
      }

      setStatus('Submitting your receipt…');
      const state = await uploadOrganizerProof(token, {
        proof,
        gcash_reference: reference,
        gcash_sender_number: sender,
      });
      toast.success('Payment received. Your organizer access is now active.');
      onSubmitted(state);
    } catch (error) {
      const apiError = toApiError(error);
      const next: Record<string, string> = {};

      for (const [field, messages] of Object.entries(apiError.errors)) {
        next[field.split('.')[0]] = messages[0];
      }

      setErrors(next);
      setFormError(Object.keys(next).length ? null : apiError.message);
    } finally {
      setSubmitting(false);
      setStatus('');
    }
  }

  async function openCheckout() {
    setStartingCheckout(true);
    try {
      const url = await startOrganizerCheckout(token);
      setCheckoutUrl(url);
      window.location.assign(url);
    } catch (error) {
      setFormError(toApiError(error).message);
    } finally {
      setStartingCheckout(false);
    }
  }

  return (
    <div className="space-y-4">
      <Card className="p-4">
        <h2 className="font-display text-lg font-bold">
          Pay {amount} for 30 days of organizer access
        </h2>
        <p className="rsvp-hint mt-1">GCash only. The amount must be exact — no rounding up or down.</p>

        <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
          <div className="rounded-[var(--radius-sm)] border-2 border-primary bg-primary-tint p-3 sm:col-span-2">
            <dt className="text-xs font-semibold tracking-wide text-primary-strong uppercase">
              Send to this GCash number
            </dt>
            <dd className="mt-1 font-mono text-2xl font-bold tracking-[0.08em] text-primary-strong">
              {payment.gcash_number}
            </dd>
          </div>
          <div className="rounded-[var(--radius-sm)] border border-line bg-surface p-2.5">
            <dt className="text-xs font-semibold tracking-wide text-muted uppercase">Account name</dt>
            <dd className="mt-0.5 font-display text-base font-bold">{payment.gcash_name}</dd>
          </div>
          <div className="rounded-[var(--radius-sm)] border border-line bg-surface p-2.5">
            <dt className="text-xs font-semibold tracking-wide text-muted uppercase">Amount</dt>
            <dd className="mt-0.5 font-display text-base font-bold">{amount} (exact)</dd>
          </div>
          <div className="rounded-[var(--radius-sm)] border border-line bg-surface p-2.5">
            <dt className="text-xs font-semibold tracking-wide text-muted uppercase">Billing</dt>
            <dd className="mt-0.5 font-display text-base font-bold">
              Monthly · {payment.period_days} days
            </dd>
          </div>
        </dl>

        {payment.gateway_enabled && (
          <div className="mt-3">
            {checkoutUrl ? (
              <ExternalLinkButton href={checkoutUrl} newTab fullWidth icon={<ExternalLink size={16} aria-hidden="true" />}>
                Pay with GCash checkout
              </ExternalLinkButton>
            ) : (
              <Button fullWidth loading={startingCheckout} onClick={() => void openCheckout()}>
                Pay with GCash checkout
              </Button>
            )}
            <p className="rsvp-hint mt-1.5">
              After paying, return here — this page updates automatically.
            </p>
          </div>
        )}
      </Card>

      <Card className="p-4">
        <h3 className="font-display text-base font-bold">Submit your GCash receipt</h3>
        <p className="rsvp-hint mt-0.5">Instant activation — no admin approval needed.</p>

        {formError && (
          <div
            role="alert"
            className="mt-3 flex items-start gap-2 rounded-[var(--radius-sm)] bg-danger-bg p-3 text-sm text-danger"
          >
            <AlertTriangle size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
            <span>{formError}</span>
          </div>
        )}

        <form
          onSubmit={(event) => {
            event.preventDefault();
            void submit();
          }}
          noValidate
          className="mt-3 space-y-4"
        >
          <Field label="GCash reference number" error={errors.gcash_reference} hint="13 to 20 digits." required>
            {(ids) => (
              <Input
                {...ids}
                inputMode="numeric"
                maxLength={20}
                value={reference}
                onChange={(event) => setReference(event.target.value.replace(/\D/g, '').slice(0, 20))}
              />
            )}
          </Field>

          <Field label="GCash receiver number" error={errors.gcash_sender_number} required>
            {(ids) => (
              <Input
                {...ids}
                type="tel"
                inputMode="numeric"
                value={sender}
                onChange={(event) => setSender(event.target.value)}
              />
            )}
          </Field>

          <Field
            label="GCash receipt screenshot"
            error={errors.proof}
            hint="JPG, PNG or WebP up to 5 MB. We check that it is a GCash receipt and that the reference matches."
            required
          >
            {(ids) => (
              <div>
                <input
                  {...ids}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="rsvp-input"
                  onChange={(event) => setProof(event.target.files?.[0] ?? null)}
                />
                {proof && <p className="rsvp-hint mt-1 truncate">{proof.name}</p>}
              </div>
            )}
          </Field>

          <label className="flex items-start gap-2 text-sm">
            <Checkbox
              className="mt-0.5"
              checked={confirmed}
              onChange={(event) => setConfirmed(event.target.checked)}
            />
            <span>
              I sent exactly {amount} to GCash {payment.gcash_number} ({payment.gcash_name}) and the
              receipt is mine.
            </span>
          </label>
          {errors.recipient_confirmed && (
            <p role="alert" className="text-sm font-medium text-danger">
              {errors.recipient_confirmed}
            </p>
          )}

          {!confirmed && (
            <p className="rsvp-hint">Tick the confirmation above to enable the receipt button.</p>
          )}

          <Button type="submit" fullWidth loading={submitting} disabled={!confirmed}>
            {submitting && status ? status : submitLabel}
          </Button>
        </form>
      </Card>

      <div className="grid gap-3 sm:grid-cols-2">
        <Card className="p-4">
          <h3 className="flex items-center gap-1.5 text-sm font-bold text-primary-strong">
            <CheckCircle2 size={15} aria-hidden="true" /> Accepted
          </h3>
          <ul className="mt-2 space-y-1 text-xs text-muted">
            {ACCEPTED.map((item) => (
              <li key={item}>• {item}</li>
            ))}
          </ul>
        </Card>
        <Card className="p-4">
          <h3 className="flex items-center gap-1.5 text-sm font-bold text-danger">
            <XCircle size={15} aria-hidden="true" /> Not accepted
          </h3>
          <ul className="mt-2 space-y-1 text-xs text-muted">
            {REJECTED.map((item) => (
              <li key={item}>• {item}</li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}

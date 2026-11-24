import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { CalendarCheck, QrCode, ShieldCheck, Sparkles, Users } from 'lucide-react';
import { BrandMark, BrandWordmark } from '@/components/layout/Brand';
import { ThemeToggle } from '@/components/layout/ThemeToggle';
import { LanguageSwitcher } from '@/components/ui/LanguageSwitcher';
import { useAuthCopy } from './authCopy';

const HIGHLIGHTS = [
  { icon: CalendarCheck, label: 'One link per event' },
  { icon: Users, label: 'Replies that land live' },
  { icon: QrCode, label: 'Scan-in at the door' },
];

/**
 * The frame every account screen shares (sign in, sign up, password reset).
 *
 * Layout follows the familiar social-login pattern:
 *  - phone: the logo lockup sits centred at the top, the form lives in a card
 *    directly underneath, so the brand is the first thing on screen;
 *  - desktop (`lg`): a brand hero on the left and the same card on the right,
 *    where it stays narrow enough to read comfortably.
 *
 * `cardAction` is the second, lower-emphasis action of the card (usually
 * "Create new account"), separated from the form by a rule the way the
 * reference layout does it.
 */
export function AuthShell({
  title,
  subtitle,
  children,
  footer,
  cardAction,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
  cardAction?: ReactNode;
}) {
  const copy = useAuthCopy();

  return (
    <div className="rsvp-auth-page min-h-[100dvh] lg:grid lg:h-[100dvh] lg:min-h-0 lg:grid-cols-[1.12fr_1fr] lg:overflow-hidden">
      {/* ── brand hero (desktop only) ──────────────────────────────── */}
      <aside className="rsvp-auth-panel relative hidden flex-col justify-between overflow-hidden p-10 lg:flex xl:p-14">
        <div aria-hidden="true" className="rsvp-auth-grid absolute inset-0" />

        {/* Oversized full logo, transparent watermark behind the hero copy. */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 -right-24 -translate-y-1/2 opacity-[0.14] xl:-right-16"
        >
          <BrandMark
            size={560}
            className="h-[74vh] max-h-[600px] w-[74vh] max-w-[600px]"
          />
        </div>

        <Link to="/" className="relative flex w-fit items-center gap-3">
          <BrandMark size={54} className="drop-shadow-[0_12px_26px_rgba(0,0,0,0.35)]" />
          <span className="flex flex-col">
            <BrandWordmark tone="inverse" className="text-[26px]" />
            <span className="mt-1.5 text-[10px] font-semibold tracking-[0.22em] text-[color:var(--auth-panel-soft)] uppercase">
              Event invitations
            </span>
          </span>
        </Link>

        <div className="relative">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[10.5px] font-semibold tracking-[0.16em] text-[color:var(--auth-panel-soft)] uppercase">
            <Sparkles size={12} aria-hidden="true" className="opacity-80" />
            Invitations &amp; attendance
          </span>

          <h2 className="mt-5 max-w-[23ch] font-display text-[clamp(32px,3.1vw,46px)] leading-[1.05] font-extrabold text-balance">
            {copy.taglineTitle}
          </h2>

          <p className="mt-5 max-w-[27rem] text-[15px] leading-relaxed text-[color:var(--auth-panel-soft)]">
            {copy.taglineBody}
          </p>

          <ul className="mt-8 flex flex-wrap gap-2">
            {HIGHLIGHTS.map(({ icon: Icon, label }) => (
              <li key={label} className="rsvp-auth-chip">
                <Icon size={14} aria-hidden="true" />
                {label}
              </li>
            ))}
          </ul>
        </div>

        <div className="relative flex items-center gap-3 border-t border-white/10 pt-5">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-white/15 bg-white/5">
            <ShieldCheck size={15} aria-hidden="true" />
          </span>
          <p className="max-w-[22rem] text-xs leading-relaxed text-[color:var(--auth-panel-soft)]">
            Built for organizers who would rather host than chase replies.
          </p>
        </div>
      </aside>

      {/* ── form column ───────────────────────────────────────────── */}
      <div className="rsvp-auth-form-panel relative flex min-h-[100dvh] flex-col lg:h-[100dvh] lg:min-h-0 lg:overflow-y-auto">
        <div className="absolute top-[max(0.75rem,env(safe-area-inset-top))] right-[max(1rem,env(safe-area-inset-right))] z-10 sm:top-[max(1rem,env(safe-area-inset-top))] sm:right-6 lg:fixed">
          <ThemeToggle />
        </div>

        {/* Phone / tablet logo lockup — the brand leads the page. */}
        <div className="flex flex-col items-center px-5 pt-10 pb-5 sm:pt-14 lg:hidden">
          <Link
            to="/"
            className="flex items-center gap-3 rounded-[var(--radius-sm)] outline-offset-4"
          >
            <BrandMark size={56} />
            <BrandWordmark className="text-[27px]" />
          </Link>
        </div>

        <div className="flex flex-1 flex-col px-4 pb-8 sm:px-8 lg:px-10 lg:py-12">
          <div className="mx-auto w-full max-w-[27rem] lg:my-auto">
            <div className="rsvp-card rsvp-auth-card relative overflow-hidden rounded-[20px] p-5 shadow-[var(--shadow-lg)] sm:p-7 lg:p-8">
              {/* Heading block: one short line, centred, with the mark above it
                  on desktop (a phone already shows the lockup above the card). */}
              <header className="flex flex-col items-center text-center">
                <BrandMark size={38} className="mb-4 hidden lg:block" />
                <h1 className="mt-1 font-display text-[25px] font-bold sm:text-[27px]">{title}</h1>
                {subtitle && <p className="rsvp-hint mt-2 max-w-[22rem]">{subtitle}</p>}
              </header>

              <div className="mt-6">{children}</div>

              {cardAction && (
                <>
                  <div className="mt-6 border-t border-line" aria-hidden="true" />
                  <div className="mt-5">{cardAction}</div>
                </>
              )}
            </div>

            {footer && <div className="mt-5 text-center text-sm text-muted">{footer}</div>}

            <div className="mt-6">
              <LanguageSwitcher />
            </div>

            <p className="mt-8 hidden text-center text-[11px] tracking-wide text-muted lg:block">
              © {new Date().getFullYear()} RSVP Event
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

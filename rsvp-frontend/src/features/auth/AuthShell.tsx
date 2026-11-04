import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { CalendarCheck, QrCode, Users } from 'lucide-react';
import { ThemeToggle } from '@/components/layout/ThemeToggle';
import { APP_NAME } from '@/lib/constants';
//auth
const HIGHLIGHTS = [
  {
    icon: CalendarCheck,
    title: 'One beautiful link per event',
    text: 'Guests open it on any device — no app to install, no account to create.',
  },
  {
    icon: Users,
    title: 'Replies as they arrive',
    text: 'See who is coming, who declined and what they need, the moment it happens.',
  },
  {
    icon: QrCode,
    title: 'Scan-in at the door',
    text: 'Every confirmed guest gets a QR ticket the door team can verify in a second.',
  },
];

/**
 * The frame every account screen shares (sign in, sign up, password reset).
 *
 * Desktop gets a two-panel layout: a gradient brand panel on the left and the
 * form on the right, which keeps the card narrow enough to stay readable. Below
 * `lg` the panel is dropped entirely so the form gets the whole screen.
 */
export function AuthShell({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="min-h-screen bg-bg lg:grid lg:grid-cols-[1.02fr_1fr]">
      {/* ── brand panel (desktop only) ─────────────────────────────── */}
      <aside className="rsvp-auth-panel relative hidden flex-col justify-between overflow-hidden p-10 lg:flex xl:p-14">
        <Link to="/" className="flex items-center gap-2.5">
          <span className="grid h-10 w-10 place-items-center rounded-[var(--radius-sm)] bg-[color:var(--auth-panel-ink)] font-display text-lg font-bold text-[color:var(--auth-panel-1)]">
            R
          </span>
          <span className="font-display text-lg font-bold tracking-tight">{APP_NAME}</span>
        </Link>

        <div className="max-w-md">
          <p className="text-[0.7rem] font-semibold uppercase tracking-[0.18em] opacity-70">
            Invitations &amp; attendance
          </p>
          <h2 className="mt-3 font-display text-[clamp(30px,3vw,42px)] leading-[1.08] font-bold">
            Every guest, every reply, in one calm place.
          </h2>
          <p className="mt-4 max-w-sm text-sm leading-relaxed opacity-80">
            Send the invitation, watch the replies come in, and welcome people at the door —
            without a spreadsheet in sight.
          </p>

          <ul className="mt-9 space-y-5">
            {HIGHLIGHTS.map(({ icon: Icon, title: highlight, text }) => (
              <li key={highlight} className="flex gap-3">
                <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full border border-white/20 bg-white/5">
                  <Icon size={15} aria-hidden="true" />
                </span>
                <span>
                  <span className="block text-sm font-semibold">{highlight}</span>
                  <span className="mt-0.5 block text-xs leading-relaxed opacity-75">{text}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>

        <p className="max-w-sm text-xs leading-relaxed opacity-60">
          Built for organizers who would rather host than chase replies.
        </p>
      </aside>

      {/* ── form column ────────────────────────────────────────────── */}
      <div className="flex min-h-screen flex-col">
        <div className="flex items-center gap-3 px-5 py-4 sm:px-8">
          <Link to="/" className="flex items-center gap-2.5 lg:hidden">
            <span className="grid h-9 w-9 place-items-center rounded-[var(--radius-sm)] bg-primary font-display font-bold text-[color:var(--on-accent)]">
              R
            </span>
            <span className="font-display text-lg font-bold">{APP_NAME}</span>
          </Link>
          <div className="ml-auto">
            <ThemeToggle />
          </div>
        </div>

        <div className="flex flex-1 items-center justify-center px-5 pb-10 sm:px-8">
          <div className="w-full max-w-[26rem]">
            <div className="rsvp-card p-6 shadow-[var(--shadow-lg)] sm:p-8">
              <h1 className="font-display text-[26px] font-bold sm:text-[28px]">{title}</h1>
              {subtitle && <p className="rsvp-hint mt-1.5">{subtitle}</p>}
              <div className="mt-6">{children}</div>
            </div>

            {footer && <div className="mt-5 text-center text-sm text-muted">{footer}</div>}
          </div>
        </div>
      </div>
    </div>
  );
}

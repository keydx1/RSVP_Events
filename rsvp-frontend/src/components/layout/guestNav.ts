import {
  CalendarDays,
  CheckCircle2,
  ClipboardPen,
  Mail,
  MessageSquareHeart,
  RefreshCcw,
  Ticket as TicketIcon,
} from 'lucide-react';
import type { NavItem } from './SidebarNav';

/**
 * GUEST SIDEBAR (requirement #9)
 *
 * All seven guest features are permanent sidebar entries. Receiving an
 * invitation is the only credential a guest needs, so every feature stays
 * enabled — no lock icons, no disabled links. Features whose data does not
 * exist yet (a ticket before confirming, for example) open their own page and
 * explain the next step there instead of blocking navigation.
 *
 * Pure function so the "always seven, always enabled" rule is directly
 * testable (see guestNav.test.ts).
 */
export function buildGuestNav(base: string): NavItem[] {
  return [
    { label: 'Invitation / Event', to: `${base}/invitation`, icon: Mail },
    { label: 'RSVP Form', to: `${base}/rsvp`, icon: ClipboardPen },
    { label: 'RSVP Confirmation', to: `${base}/confirmation`, icon: CheckCircle2 },
    { label: 'Update / Cancel RSVP', to: `${base}/manage`, icon: RefreshCcw },
    { label: 'E-Ticket & QR', to: `${base}/ticket`, icon: TicketIcon },
    { label: 'Event Details & Calendar', to: `${base}/details`, icon: CalendarDays },
    { label: 'Feedback', to: `${base}/feedback`, icon: MessageSquareHeart },
  ];
}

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
import type { GuestPermissions } from '@/types/models';

/**
 * GUEST SIDEBAR (requirement #9)
 *
 * All seven guest features are permanent sidebar entries. A feature that is not
 * available yet is *disabled* — never removed — so the list always has exactly
 * seven items and each feature stays one click away (§4.3 rule 2).
 *
 * Pure function so the "always seven" rule and the enable/disable rules are
 * directly testable (see guestNav.test.ts).
 */
export function buildGuestNav(base: string, permissions?: GuestPermissions | null): NavItem[] {
  return [
    { label: 'Invitation / Event', to: `${base}/invitation`, icon: Mail },
    {
      label: 'RSVP Form',
      to: `${base}/rsvp`,
      icon: ClipboardPen,
      disabled: permissions ? !permissions.rsvp_form : false,
      disabledReason: 'RSVP is closed',
    },
    {
      label: 'RSVP Confirmation',
      to: `${base}/confirmation`,
      icon: CheckCircle2,
      disabled: permissions ? !permissions.confirmation : false,
      disabledReason: 'No RSVP yet',
    },
    {
      label: 'Update / Cancel RSVP',
      to: `${base}/manage`,
      icon: RefreshCcw,
      disabled: permissions ? !permissions.manage_rsvp : false,
      disabledReason: 'No RSVP to manage',
    },
    {
      label: 'E-Ticket & QR',
      to: `${base}/ticket`,
      icon: TicketIcon,
      disabled: permissions ? !permissions.ticket : false,
      disabledReason: 'Confirm your RSVP first',
    },
    { label: 'Event Details & Calendar', to: `${base}/details`, icon: CalendarDays },
    {
      label: 'Feedback',
      to: `${base}/feedback`,
      icon: MessageSquareHeart,
      disabled: permissions ? !permissions.feedback : false,
      disabledReason: 'Opens after the event',
    },
  ];
}

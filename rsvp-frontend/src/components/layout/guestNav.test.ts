import { describe, expect, it } from 'vitest';
import { buildGuestNav } from './guestNav';
import { GUEST_FEATURE_COUNT } from '@/lib/constants';
import type { GuestPermissions } from '@/types/models';

const BASE = '/guest/abc123';

const OPEN: GuestPermissions = {
  invitation: true,
  rsvp_form: true,
  confirmation: true,
  manage_rsvp: true,
  ticket: true,
  details: true,
  feedback: true,
  rsvp_open: true,
  event_over: false,
};

/** Nothing is available yet: an invitee who has not responded. */
const FRESH: GuestPermissions = {
  ...OPEN,
  confirmation: false,
  manage_rsvp: false,
  ticket: false,
  feedback: false,
};

const CLOSED: GuestPermissions = { ...FRESH, rsvp_form: false };
const AFTER_EVENT: GuestPermissions = { ...OPEN, rsvp_form: false, feedback: true, event_over: true };

const labels = (items: ReturnType<typeof buildGuestNav>) => items.map((item) => item.label);

describe('buildGuestNav', () => {
  /* Requirement #7 — exactly seven nav items at every breakpoint. */
  it('always has seven items, whatever the permissions', () => {
    for (const permissions of [null, OPEN, FRESH, CLOSED, AFTER_EVENT]) {
      expect(buildGuestNav(BASE, permissions)).toHaveLength(GUEST_FEATURE_COUNT);
    }
    expect(GUEST_FEATURE_COUNT).toBe(7);
  });

  it('keeps the seven features in the documented G1–G7 order', () => {
    expect(labels(buildGuestNav(BASE, OPEN))).toEqual([
      'Invitation / Event',
      'RSVP Form',
      'RSVP Confirmation',
      'Update / Cancel RSVP',
      'E-Ticket & QR',
      'Event Details & Calendar',
      'Feedback',
    ]);
  });

  it('never removes a feature — the same seven labels appear in every state', () => {
    const open = labels(buildGuestNav(BASE, OPEN));
    for (const permissions of [null, FRESH, CLOSED, AFTER_EVENT]) {
      expect(labels(buildGuestNav(BASE, permissions))).toEqual(open);
    }
  });

  it('scopes every link to the invitation token', () => {
    for (const item of buildGuestNav(BASE, OPEN)) {
      expect(item.to.startsWith(`${BASE}/`)).toBe(true);
    }
  });

  it('gives every item an icon', () => {
    for (const item of buildGuestNav(BASE, OPEN)) {
      // lucide-react exports icons as forwardRef components (objects, not functions).
      expect(item.icon).toBeTruthy();
    }
  });

  it('does not disable anything while the permissions are still loading', () => {
    expect(buildGuestNav(BASE, null).filter((item) => item.disabled)).toEqual([]);
  });

  it('disables confirmation, manage, ticket and feedback before an RSVP exists', () => {
    const disabled = buildGuestNav(BASE, FRESH)
      .filter((item) => item.disabled)
      .map((item) => item.label);

    expect(disabled).toEqual(['RSVP Confirmation', 'Update / Cancel RSVP', 'E-Ticket & QR', 'Feedback']);
  });

  it('explains why each disabled feature is disabled', () => {
    for (const item of buildGuestNav(BASE, FRESH)) {
      if (item.disabled) expect(item.disabledReason).toBeTruthy();
    }
  });

  it('disables the RSVP form once the deadline passes', () => {
    const rsvpForm = buildGuestNav(BASE, CLOSED).find((item) => item.label === 'RSVP Form');
    expect(rsvpForm?.disabled).toBe(true);
    expect(rsvpForm?.disabledReason).toBe('RSVP is closed');
  });

  it('keeps RSVP Confirmation enabled once there is an RSVP, and ticket with it', () => {
    const items = buildGuestNav(BASE, OPEN);
    const byLabel = (label: string) => items.find((item) => item.label === label);

    expect(byLabel('RSVP Confirmation')?.disabled).toBeFalsy();
    expect(byLabel('Update / Cancel RSVP')?.disabled).toBeFalsy();
    expect(byLabel('E-Ticket & QR')?.disabled).toBeFalsy();
  });

  it('always keeps the invitation and event details reachable', () => {
    for (const permissions of [null, FRESH, CLOSED, AFTER_EVENT]) {
      const items = buildGuestNav(BASE, permissions);
      // `disabled` is only set when a rule disables the item.
      expect(items.find((item) => item.label === 'Invitation / Event')?.disabled).toBeFalsy();
      expect(items.find((item) => item.label === 'Event Details & Calendar')?.disabled).toBeFalsy();
    }
  });

  it('opens feedback only after the event is over', () => {
    const before = buildGuestNav(BASE, { ...OPEN, feedback: false });
    const after = buildGuestNav(BASE, AFTER_EVENT);

    expect(before.find((item) => item.label === 'Feedback')?.disabled).toBe(true);
    expect(after.find((item) => item.label === 'Feedback')?.disabled).toBeFalsy();
  });
});

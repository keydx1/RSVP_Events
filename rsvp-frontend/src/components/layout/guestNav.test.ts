import { describe, expect, it } from 'vitest';
import { buildGuestNav } from './guestNav';
import { GUEST_FEATURE_COUNT } from '@/lib/constants';

const BASE = '/guest/abc123';

const labels = (items: ReturnType<typeof buildGuestNav>) => items.map((item) => item.label);

describe('buildGuestNav', () => {
  /* Requirement #7 — exactly seven nav items at every breakpoint. */
  it('always has seven items', () => {
    expect(buildGuestNav(BASE)).toHaveLength(GUEST_FEATURE_COUNT);
    expect(GUEST_FEATURE_COUNT).toBe(7);
  });

  it('keeps the seven features in the documented G1–G7 order', () => {
    expect(labels(buildGuestNav(BASE))).toEqual([
      'Invitation / Event',
      'RSVP Form',
      'RSVP Confirmation',
      'Update / Cancel RSVP',
      'E-Ticket & QR',
      'Event Details & Calendar',
      'Feedback',
    ]);
  });

  /* A received invitation unlocks every feature: nothing is ever disabled. */
  it('never locks a feature', () => {
    const items = buildGuestNav(BASE);

    expect(items.filter((item) => item.disabled)).toEqual([]);
    expect(items.filter((item) => item.disabledReason)).toEqual([]);
  });

  it('scopes every link to the invitation token', () => {
    for (const item of buildGuestNav(BASE)) {
      expect(item.to.startsWith(`${BASE}/`)).toBe(true);
    }
  });

  it('gives every item an icon', () => {
    for (const item of buildGuestNav(BASE)) {
      // lucide-react exports icons as forwardRef components (objects, not functions).
      expect(item.icon).toBeTruthy();
    }
  });
});

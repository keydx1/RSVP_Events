import { describe, expect, it } from 'vitest';
import { roleHome } from './roleHome';
import type { OrganizerStatus } from '@/types/organizer';

function organizer(status: OrganizerStatus['status']): OrganizerStatus {
  return { status, until: null };
}

describe('roleHome with organizer state', () => {
  it('sends an active organizer to the dashboard', () => {
    expect(roleHome('organizer', organizer('active'))).toBe('/organizer/dashboard');
  });

  it('sends an expired organizer to renewal', () => {
    expect(roleHome('organizer', organizer('expired'))).toBe('/organizer/renew');
  });

  it('sends a guest with a pending application to the status page', () => {
    expect(roleHome('guest', organizer('payment_pending'))).toBe('/organizer/pending');
    expect(roleHome('guest', organizer('pending_review'))).toBe('/organizer/pending');
  });

  it('sends an expired guest organizer to renewal', () => {
    expect(roleHome('guest', organizer('expired'))).toBe('/organizer/renew');
  });

  it('keeps a plain guest on the invitation list', () => {
    expect(roleHome('guest', organizer('none'))).toBe('/guest/invitations');
    expect(roleHome('guest')).toBe('/guest/invitations');
  });
});

import { beforeEach, describe, expect, it } from 'vitest';
import { readSeenIds, rememberSeenIds } from './announcementReadState';

beforeEach(() => {
  window.localStorage.clear();
});

describe('announcement read state', () => {
  it('starts empty for a fresh account', () => {
    expect(readSeenIds(7)).toEqual([]);
  });

  it('remembers the announcements an organizer has opened', () => {
    rememberSeenIds(7, [3, 5]);
    expect(readSeenIds(7)).toEqual([3, 5]);
  });

  it('keeps each account separate', () => {
    rememberSeenIds(7, [3]);
    expect(readSeenIds(8)).toEqual([]);
  });

  it('ignores a corrupted value instead of breaking the header', () => {
    window.localStorage.setItem('announcements-seen:7', '{not json');
    expect(readSeenIds(7)).toEqual([]);
  });

  it('drops values that are not announcement ids', () => {
    window.localStorage.setItem('announcements-seen:7', '["3",4,null]');
    expect(readSeenIds(7)).toEqual([4]);
  });
});

import { readHiddenIds, rememberHiddenIds } from './announcementReadState';

describe('hidden announcements', () => {
  beforeEach(() => window.localStorage.clear());

  it('remembers the notifications an organizer deleted, per account', () => {
    rememberHiddenIds(7, [4, 5]);

    expect(readHiddenIds(7)).toEqual([4, 5]);
    expect(readHiddenIds(8)).toEqual([]);
  });

  it('ignores malformed hidden state', () => {
    window.localStorage.setItem('announcements-hidden:7', '{not json');

    expect(readHiddenIds(7)).toEqual([]);
  });
});

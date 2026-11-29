import { useNow } from './useNow';

/** The three timestamps that decide whether an event is live or already closed. */
export interface EventTimestamps {
  starts_at?: string | null;
  ends_at?: string | null;
  rsvp_deadline?: string | null;
}

export interface EventClock {
  /** Current time in ms; changes every tick, so screens re-render on their own. */
  now: number;
  hasStarted: boolean;
  isOver: boolean;
  rsvpClosed: boolean;
}

function timestamp(value: string | null | undefined): number | null {
  if (!value) return null;
  const time = new Date(value).getTime();
  return Number.isNaN(time) ? null : time;
}

/**
 * Live state of `starts_at`, `ends_at` and `rsvp_deadline`, re-evaluated every
 * second.
 *
 * The API sends `is_over` and `rsvp_open` as a snapshot from the last fetch, so
 * a page left open keeps saying "starts in 2 minutes" long after the start.
 * Deriving the state from the timestamps here keeps the countdown, the status
 * line and the RSVP form honest without a reload. An event without an end time
 * is over from its start, mirroring the server's `ends_at ?? starts_at` rule.
 */
export function useEventClock(
  event: EventTimestamps | null | undefined,
  intervalMs = 1000,
): EventClock {
  const now = useNow(intervalMs);
  const start = timestamp(event?.starts_at);
  const end = timestamp(event?.ends_at) ?? start;
  const deadline = timestamp(event?.rsvp_deadline);

  return {
    now,
    hasStarted: start !== null && now >= start,
    isOver: end !== null && now >= end,
    rsvpClosed: deadline !== null && now >= deadline,
  };
}

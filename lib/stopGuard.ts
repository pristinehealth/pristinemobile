import { useEffect, useState } from 'react';

/** A shift cannot be ended until it has run this long. */
export const MIN_SHIFT_SECONDS = 15 * 60;

export interface StopGuard {
  canStop: boolean;
  /** Seconds left before the shift may be ended; 0 once it may. */
  remainingSec: number;
  /** The wait, as "3m 20s". */
  remainingLabel: string;
}

const unixNow = () => Math.floor(Date.now() / 1000);

/** Start of a running timesheet in unix seconds, from either a unix string or a "YYYY-MM-DD HH:mm:ss" stamp. */
export function timesheetStartUnix(startTime: unknown): number | null {
  if (startTime === null || startTime === undefined || startTime === '') return null;
  const raw = String(startTime);
  const unix = /^\d+$/.test(raw)
    ? parseInt(raw, 10)
    : Math.floor(new Date(raw.replace(' ', 'T')).getTime() / 1000);
  return Number.isFinite(unix) && unix > 0 ? unix : null;
}

/**
 * Whether a shift that started at `startUnix` may be ended at `nowUnix`.
 * With no usable start time there is nothing to wait for, so ending is allowed.
 */
export function stopGuardAt(startUnix: number | null, nowUnix: number = unixNow()): StopGuard {
  const elapsed = startUnix === null ? MIN_SHIFT_SECONDS : nowUnix - startUnix;
  const remainingSec = Math.min(MIN_SHIFT_SECONDS, Math.max(0, MIN_SHIFT_SECONDS - elapsed));
  return {
    canStop: remainingSec === 0,
    remainingSec,
    remainingLabel: `${Math.floor(remainingSec / 60)}m ${remainingSec % 60}s`,
  };
}

/**
 * The stop guard for a running shift, kept current: it re-renders the screen
 * once a second while the caregiver is still waiting and stops once they may
 * end the shift. Pass null when no shift is running on this screen.
 */
export function useStopGuard(startUnix: number | null): StopGuard {
  const [now, setNow] = useState(unixNow);
  const guard = stopGuardAt(startUnix, now);
  const waiting = !guard.canStop;

  useEffect(() => {
    if (!waiting) return;
    const id = setInterval(() => setNow(unixNow()), 1000);
    return () => clearInterval(id);
  }, [waiting, startUnix]);

  return guard;
}

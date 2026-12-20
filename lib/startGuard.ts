import { useEffect, useState } from 'react';

export interface StartGuard {
  /** True while it is still before the moment clock-in opens. */
  tooEarly: boolean;
  /** When clock-in opens, or null when the shift has no opening time. */
  opensAt: Date | null;
}

const unixNow = () => Math.floor(Date.now() / 1000);

/**
 * The unix second from which the server accepts a clock-in. Only the app's
 * own shifts carry it; a task without one can be started at any time.
 */
export function clockInOpensUnix(task: any): number | null {
  const unix = Number(task?.clock_in_opens_at);
  return Number.isFinite(unix) && unix > 0 ? unix : null;
}

/** Whether a shift whose clock-in opens at `opensUnix` may be started at `nowUnix`. */
export function startGuardAt(opensUnix: number | null, nowUnix: number = unixNow()): StartGuard {
  return {
    tooEarly: opensUnix !== null && nowUnix < opensUnix,
    opensAt: opensUnix === null ? null : new Date(opensUnix * 1000),
  };
}

/**
 * The start guard, kept current: while the caregiver is waiting it checks the
 * clock every few seconds, so the start button unlocks on its own.
 */
export function useStartGuard(opensUnix: number | null): StartGuard {
  const [now, setNow] = useState(unixNow);
  const guard = startGuardAt(opensUnix, now);
  const waiting = guard.tooEarly;

  useEffect(() => {
    if (!waiting) return;
    const id = setInterval(() => setNow(unixNow()), 5000);
    return () => clearInterval(id);
  }, [waiting, opensUnix]);

  return guard;
}

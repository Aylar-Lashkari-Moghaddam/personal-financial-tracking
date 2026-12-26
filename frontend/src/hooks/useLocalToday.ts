import { useEffect, useState } from 'react';
import { msUntilNextLocalMidnight, toIsoDate } from '../utils/dates';

/**
 * Current local calendar date as YYYY-MM-DD. Re-syncs at local midnight and
 * whenever the window regains focus or visibility (covers throttled timers,
 * clock changes, and laptop sleep).
 */
export function useLocalToday(): string {
  const [today, setToday] = useState(() => toIsoDate(new Date()));

  useEffect(() => {
    let timer: number | undefined;

    function sync() {
      const now = new Date();
      setToday(toIsoDate(now));
      window.clearTimeout(timer);
      timer = window.setTimeout(
        sync,
        Math.max(1000, msUntilNextLocalMidnight(now) + 50),
      );
    }

    sync();
    window.addEventListener('focus', sync);
    document.addEventListener('visibilitychange', sync);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('focus', sync);
      document.removeEventListener('visibilitychange', sync);
    };
  }, []);

  return today;
}

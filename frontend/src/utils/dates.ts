import type { ReportPreset } from '../types';

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

function makeLocalDate(year: number, monthIndex: number, day: number): Date {
  // setFullYear avoids the legacy 0..99 => 1900..1999 constructor mapping.
  const date = new Date(2000, 0, 1);
  date.setHours(0, 0, 0, 0);
  date.setFullYear(year, monthIndex, day);
  return date;
}

/** Local calendar date formatted as YYYY-MM-DD (no UTC conversion). */
export function toIsoDate(date: Date): string {
  return `${String(date.getFullYear()).padStart(4, '0')}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function getPresetRange(
  preset: Exclude<ReportPreset, 'custom'>,
  today: Date = new Date(),
): { from: string; to: string } {
  const year = today.getFullYear();
  const month = today.getMonth();
  const day = today.getDate();

  if (preset === 'today') {
    const iso = toIsoDate(makeLocalDate(year, month, day));
    return { from: iso, to: iso };
  }

  if (preset === 'week') {
    // Rolling last 7 days including today.
    return {
      from: toIsoDate(makeLocalDate(year, month, day - 6)),
      to: toIsoDate(makeLocalDate(year, month, day)),
    };
  }

  // This Month: first day through last day of the current local calendar month.
  return {
    from: toIsoDate(makeLocalDate(year, month, 1)),
    to: toIsoDate(makeLocalDate(year, month + 1, 0)),
  };
}

/** Preset range calculated from a local calendar date in YYYY-MM-DD form. */
export function getPresetRangeFromIso(
  preset: Exclude<ReportPreset, 'custom'>,
  todayIso: string,
): { from: string; to: string } {
  const [year, month, day] = todayIso.split('-').map(Number);
  return getPresetRange(preset, makeLocalDate(year, month - 1, day));
}

/** Milliseconds until the next local midnight (for day-boundary refresh timers). */
export function msUntilNextLocalMidnight(now: Date = new Date()): number {
  const nextMidnight = makeLocalDate(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + 1,
  );
  return Math.max(0, nextMidnight.getTime() - now.getTime());
}

/** Returns true for a syntactically valid YYYY-MM-DD calendar date (years 0001..9999). */
export function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const [year, month, day] = value.split('-').map(Number);
  if (year < 1 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const date = makeLocalDate(year, month - 1, day);
  return (
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
  );
}

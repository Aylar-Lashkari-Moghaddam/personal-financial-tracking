import { describe, expect, it } from 'vitest';
import {
  getPresetRange,
  getPresetRangeFromIso,
  isValidIsoDate,
  msUntilNextLocalMidnight,
  toIsoDate,
} from './dates';

describe('toIsoDate', () => {
  it('formats the local calendar date without UTC conversion', () => {
    expect(toIsoDate(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
    expect(toIsoDate(new Date(2026, 11, 31, 0, 0))).toBe('2026-12-31');
  });

  it('pads years below 1000', () => {
    const date = new Date(2000, 0, 1);
    date.setFullYear(99, 11, 31);
    expect(toIsoDate(date)).toBe('0099-12-31');
  });
});

describe('getPresetRange', () => {
  it('Today is the current local date', () => {
    expect(getPresetRange('today', new Date(2026, 11, 25))).toEqual({
      from: '2026-12-25',
      to: '2026-12-25',
    });
  });

  it('This Week is a rolling 7-day window including today', () => {
    expect(getPresetRange('week', new Date(2026, 11, 25))).toEqual({
      from: '2026-12-19',
      to: '2026-12-25',
    });
    expect(getPresetRange('week', new Date(2026, 0, 2))).toEqual({
      from: '2025-12-27',
      to: '2026-01-02',
    });
  });

  it('This Month spans the first through last day of the current month', () => {
    expect(getPresetRange('month', new Date(2026, 11, 25))).toEqual({
      from: '2026-12-01',
      to: '2026-12-31',
    });
    expect(getPresetRange('month', new Date(2024, 1, 10))).toEqual({
      from: '2024-02-01',
      to: '2024-02-29',
    });
    expect(getPresetRange('month', new Date(2026, 0, 31))).toEqual({
      from: '2026-01-01',
      to: '2026-01-31',
    });
  });
});

describe('getPresetRangeFromIso', () => {
  it('derives the same ranges from a YYYY-MM-DD local date', () => {
    expect(getPresetRangeFromIso('today', '2026-03-01')).toEqual({
      from: '2026-03-01',
      to: '2026-03-01',
    });
    expect(getPresetRangeFromIso('week', '2026-03-01')).toEqual({
      from: '2026-02-23',
      to: '2026-03-01',
    });
    expect(getPresetRangeFromIso('week', '2024-03-01')).toEqual({
      from: '2024-02-24',
      to: '2024-03-01',
    });
    expect(getPresetRangeFromIso('month', '2024-02-15')).toEqual({
      from: '2024-02-01',
      to: '2024-02-29',
    });
  });
});

describe('msUntilNextLocalMidnight', () => {
  it('counts down to the next local calendar day', () => {
    const now = new Date(2026, 11, 25, 23, 59, 30, 0);
    const nextMidnight = new Date(2026, 11, 26, 0, 0, 0, 0);
    expect(msUntilNextLocalMidnight(now)).toBe(nextMidnight.getTime() - now.getTime());
  });

  it('returns a positive delay earlier in the day', () => {
    const now = new Date(2026, 11, 25, 10, 0, 0, 0);
    const delay = msUntilNextLocalMidnight(now);
    const wake = new Date(now.getTime() + delay);
    expect(delay).toBeGreaterThan(0);
    expect(wake.getFullYear()).toBe(2026);
    expect(wake.getMonth()).toBe(11);
    expect(wake.getDate()).toBe(26);
    expect(wake.getHours()).toBe(0);
  });
});

describe('isValidIsoDate', () => {
  it('accepts real calendar dates and leap days', () => {
    expect(isValidIsoDate('2026-12-25')).toBe(true);
    expect(isValidIsoDate('2024-02-29')).toBe(true);
    expect(isValidIsoDate('0001-01-01')).toBe(true);
    expect(isValidIsoDate('0099-12-31')).toBe(true);
  });

  it('rejects invalid dates and malformed formats', () => {
    for (const value of [
      '2025-02-29',
      '2026-02-30',
      '2026-13-01',
      '2026-00-10',
      '2026-12-32',
      '2026-1-1',
      '0000-01-01',
      '2026-12-25T00:00:00',
      '',
    ]) {
      expect(isValidIsoDate(value), value).toBe(false);
    }
  });
});

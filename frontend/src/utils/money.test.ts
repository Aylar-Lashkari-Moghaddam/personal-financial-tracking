import { describe, expect, it } from 'vitest';
import { formatMinor, MAX_AMOUNT_MINOR, parseAmount } from './money';

describe('parseAmount', () => {
  it('parses decimal amounts into integer minor units', () => {
    expect(parseAmount('1250.50')).toEqual({ ok: true, minor: 125050 });
    expect(parseAmount('1250')).toEqual({ ok: true, minor: 125000 });
    expect(parseAmount('0.5')).toEqual({ ok: true, minor: 50 });
    expect(parseAmount('0.05')).toEqual({ ok: true, minor: 5 });
    expect(parseAmount('  12.50 ')).toEqual({ ok: true, minor: 1250 });
  });

  it('accepts the max amount exactly and rejects one minor unit above', () => {
    expect(parseAmount('9999999.99')).toEqual({
      ok: true,
      minor: MAX_AMOUNT_MINOR,
    });
    expect(parseAmount('10000000')).toEqual({ ok: false, reason: 'out_of_range' });
    expect(parseAmount('10000000.00')).toEqual({ ok: false, reason: 'out_of_range' });
  });

  it('rejects zero and negative amounts as out of range', () => {
    expect(parseAmount('0')).toEqual({ ok: false, reason: 'out_of_range' });
    expect(parseAmount('0.00')).toEqual({ ok: false, reason: 'out_of_range' });
    expect(parseAmount('-5')).toEqual({ ok: false, reason: 'out_of_range' });
    expect(parseAmount('-5.50')).toEqual({ ok: false, reason: 'out_of_range' });
  });

  it('rejects malformed input and excess decimal precision', () => {
    for (const input of ['', 'abc', '10.999', '1,250', '.50', '10.', '+5', '1e3']) {
      expect(parseAmount(input), input).toEqual({ ok: false, reason: 'format' });
    }
  });

  it('normalizes Persian and Arabic-Indic digits and separators', () => {
    expect(parseAmount('۱٬۲۵۰٫۵۰')).toEqual({ ok: true, minor: 125050 });
    expect(parseAmount('١٢٥٠٫٥٠')).toEqual({ ok: true, minor: 125050 });
    expect(parseAmount('۱۲۳')).toEqual({ ok: true, minor: 12300 });
  });
});

describe('formatMinor', () => {
  it('formats English values with grouping and two decimals', () => {
    expect(formatMinor(0, 'en')).toBe('0.00');
    expect(formatMinor(5, 'en')).toBe('0.05');
    expect(formatMinor(50, 'en')).toBe('0.50');
    expect(formatMinor(125050, 'en')).toBe('1,250.50');
    expect(formatMinor(1999999998, 'en')).toBe('19,999,999.98');
    expect(formatMinor(999999999, 'en')).toBe('9,999,999.99');
  });

  it('formats negative values including values below one major unit', () => {
    expect(formatMinor(-500, 'en')).toBe('-5.00');
    expect(formatMinor(-50, 'en')).toBe('-0.50');
    expect(formatMinor(-125050, 'en')).toBe('-1,250.50');
  });

  it('formats Persian values with Persian digits and separators', () => {
    expect(formatMinor(0, 'fa')).toBe('۰٫۰۰');
    expect(formatMinor(125050, 'fa')).toBe('۱٬۲۵۰٫۵۰');
    expect(formatMinor(999999999, 'fa')).toBe('۹٬۹۹۹٬۹۹۹٫۹۹');
    expect(formatMinor(-500, 'fa')).toBe('\u200e−۵٫۰۰');
    expect(formatMinor(-50, 'fa')).toBe('\u200e−۰٫۵۰');
  });

  it('splits major and fractional digits without floating-point division', () => {
    expect(formatMinor(Number.MAX_SAFE_INTEGER, 'en')).toBe(
      '90,071,992,547,409.91',
    );
    expect(formatMinor(101, 'en')).toBe('1.01');
    expect(formatMinor(110, 'en')).toBe('1.10');
  });
});

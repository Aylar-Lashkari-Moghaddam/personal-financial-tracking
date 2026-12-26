import type { Language } from '../i18n/messages';

export const MAX_AMOUNT_MINOR = 999_999_999;

const PERSIAN_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
const ARABIC_INDIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';

export type AmountParseResult =
  | { ok: true; minor: number }
  | { ok: false; reason: 'format' | 'out_of_range' };

/** Normalize Persian/Arabic-Indic digits and separators so fa keyboards work. */
function normalizeAmountInput(raw: string): string {
  return raw
    .replace(/[۰-۹]/g, (digit) => String(PERSIAN_DIGITS.indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String(ARABIC_INDIC_DIGITS.indexOf(digit)))
    .replace(/٫/g, '.')
    .replace(/٬/g, '');
}

/**
 * Parse a user-typed decimal amount (max 2 decimal places) into integer minor units.
 * Input may use Persian/Arabic-Indic digits or the Persian decimal/thousands separators.
 */
export function parseAmount(input: string): AmountParseResult {
  const trimmed = normalizeAmountInput(input).trim();
  // A well-formed negative number is a range problem (amount must be > 0).
  if (/^-\d+(\.\d{1,2})?$/.test(trimmed)) {
    return { ok: false, reason: 'out_of_range' };
  }
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) {
    return { ok: false, reason: 'format' };
  }
  const [whole, fraction = ''] = trimmed.split('.');
  const cents = Number((fraction + '00').slice(0, 2));
  const minor = Number(whole) * 100 + cents;
  if (!Number.isSafeInteger(minor) || minor <= 0 || minor > MAX_AMOUNT_MINOR) {
    return { ok: false, reason: 'out_of_range' };
  }
  return { ok: true, minor };
}

interface LocaleFormatting {
  integer: Intl.NumberFormat;
  fraction: Intl.NumberFormat;
  decimal: string;
  negativePrefix: string;
  negativeSuffix: string;
}

function createLocaleFormatting(locale: string): LocaleFormatting {
  const integer = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 });
  const fraction = new Intl.NumberFormat(locale, {
    minimumIntegerDigits: 2,
    maximumFractionDigits: 0,
    useGrouping: false,
  });
  const decimal =
    new Intl.NumberFormat(locale)
      .formatToParts(1.5)
      .find((part) => part.type === 'decimal')?.value ?? '.';
  const negativeParts = integer.formatToParts(-1);
  const integerIndex = negativeParts.findIndex((part) => part.type === 'integer');
  return {
    integer,
    fraction,
    decimal,
    negativePrefix: negativeParts
      .slice(0, integerIndex)
      .map((part) => part.value)
      .join(''),
    negativeSuffix: negativeParts
      .slice(integerIndex + 1)
      .map((part) => part.value)
      .join(''),
  };
}

const FORMATTERS: Record<Language, LocaleFormatting> = {
  en: createLocaleFormatting('en-US'),
  fa: createLocaleFormatting('fa-IR'),
};

/**
 * Format integer minor units for display without floating-point money math.
 * Major and fractional digits are split with BigInt integer division and then
 * localized (grouping, digits, decimal separator, minus sign).
 */
export function formatMinor(minor: number, lang: Language): string {
  const { integer, fraction, decimal, negativePrefix, negativeSuffix } = FORMATTERS[lang];
  const negative = minor < 0;
  const unsigned = BigInt(minor);
  const absolute = unsigned < 0n ? -unsigned : unsigned;
  const major = absolute / 100n;
  const cents = Number(absolute % 100n);
  const body = `${integer.format(major)}${decimal}${fraction.format(cents)}`;
  return negative ? `${negativePrefix}${body}${negativeSuffix}` : body;
}

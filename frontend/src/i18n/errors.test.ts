import { describe, expect, it } from 'vitest';
import { ApiError } from '../api/client';
import { describeError } from './errors';
import { en, fa } from './messages';

function validation(field?: string, reason?: string): ApiError {
  return new ApiError(422, 'VALIDATION_ERROR', 'validation failed', field, reason);
}

describe('describeError', () => {
  it('maps transport, not-found, server and unknown errors', () => {
    expect(describeError(new ApiError(0, 'NETWORK_ERROR', 'offline'), en)).toBe(
      en.errNetwork,
    );
    expect(describeError(new ApiError(404, 'NOT_FOUND', 'missing', 'id'), en)).toBe(
      en.errNotFound,
    );
    expect(describeError(new ApiError(500, 'INTERNAL_ERROR', 'boom'), en)).toBe(
      en.errGeneric,
    );
    expect(describeError(new ApiError(503, 'SOMETHING', 'boom'), en)).toBe(
      en.errGeneric,
    );
    expect(describeError(new Error('plain error'), en)).toBe(en.errGeneric);
  });

  it('maps validation errors by field', () => {
    expect(describeError(validation('amount_minor'), en)).toBe(en.errAmount);
    expect(describeError(validation('type'), en)).toBe(en.errType);
    expect(describeError(validation('date'), en)).toBe(en.errDate);
    expect(describeError(validation('note'), en)).toBe(en.errNote);
    expect(describeError(validation('category'), en)).toBe(en.errCategory);
    expect(describeError(validation('unknown'), en)).toBe(en.errValidation);
    expect(describeError(validation(), en)).toBe(en.errValidation);
  });

  it('uses the backend reason to distinguish report date errors', () => {
    expect(describeError(validation('from', 'missing'), en)).toBe(en.errDateRequired);
    expect(describeError(validation('to', 'missing'), en)).toBe(en.errDateRequired);
    expect(describeError(validation('from', 'invalid_date'), en)).toBe(en.errDate);
    expect(describeError(validation('to', 'invalid_date'), en)).toBe(en.errDate);
    expect(describeError(validation('from', 'inverted_range'), en)).toBe(
      en.errDateRange,
    );
    // Older/unknown reason falls back to the range message.
    expect(describeError(validation('to'), en)).toBe(en.errDateRange);
  });

  it('resolves messages in the active language', () => {
    expect(describeError(validation('from', 'missing'), fa)).toBe(fa.errDateRequired);
    expect(describeError(validation('from', 'invalid_date'), fa)).toBe(fa.errDate);
    expect(describeError(validation('from', 'inverted_range'), fa)).toBe(
      fa.errDateRange,
    );
    expect(describeError(new ApiError(0, 'NETWORK_ERROR', 'offline'), fa)).toBe(
      fa.errNetwork,
    );
  });
});

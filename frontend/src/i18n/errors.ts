import { ApiError } from '../api/client';
import type { Messages } from './messages';

export function describeError(error: unknown, t: Messages): string {
  if (error instanceof ApiError) {
    if (error.code === 'NETWORK_ERROR') {
      return t.errNetwork;
    }
    if (error.code === 'NOT_FOUND') {
      return t.errNotFound;
    }
    if (error.code === 'INTERNAL_ERROR' || error.status >= 500) {
      return t.errGeneric;
    }
    if (error.code === 'VALIDATION_ERROR') {
      switch (error.field) {
        case 'amount_minor':
          return t.errAmount;
        case 'type':
          return t.errType;
        case 'date':
          return t.errDate;
        case 'from':
        case 'to':
          if (error.reason === 'missing') {
            return t.errDateRequired;
          }
          if (error.reason === 'invalid_date') {
            return t.errDate;
          }
          return t.errDateRange;
        case 'note':
          return t.errNote;
        case 'category':
          return t.errCategory;
        default:
          return t.errValidation;
      }
    }
    return t.errGeneric;
  }
  return t.errGeneric;
}

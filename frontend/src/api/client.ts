import type {
  Balance,
  ErrorEnvelope,
  ExpenseReport,
  Transaction,
  TransactionCreate,
} from '../types';

export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? 'http://127.0.0.1:8000').replace(
  /\/$/,
  '',
);

export class ApiError extends Error {
  status: number;
  code: string;
  field?: string;
  reason?: string;

  constructor(
    status: number,
    code: string,
    message: string,
    field?: string,
    reason?: string,
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.field = field;
    this.reason = reason;
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      cache: 'no-store',
      ...options,
      headers: {
        Accept: 'application/json',
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...(options.headers ?? {}),
      },
    });
  } catch {
    throw new ApiError(0, 'NETWORK_ERROR', 'Network error');
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const raw = await response.text();
  let parsed: unknown = null;
  if (raw) {
    try {
      parsed = JSON.parse(raw);
    } catch {
      throw new ApiError(
        response.status,
        'UNEXPECTED_RESPONSE',
        'Unexpected response from the local service',
      );
    }
  }

  if (!response.ok) {
    const error = (parsed as ErrorEnvelope | null)?.error;
    throw new ApiError(
      response.status,
      error?.code ?? 'UNKNOWN_ERROR',
      error?.message ?? response.statusText ?? 'Request failed',
      error?.field,
      error?.reason,
    );
  }

  return parsed as T;
}

/** Presence stream for the local launcher: keeps the servers alive while a tab is open. */
export function openSessionStream(): EventSource {
  return new EventSource(`${API_BASE_URL}/api/session/stream`);
}

export const api = {
  listTransactions: () => request<Transaction[]>('/api/transactions'),

  createTransaction: (payload: TransactionCreate) =>
    request<Transaction>('/api/transactions', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deleteTransaction: (id: string) =>
    request<void>(`/api/transactions/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  getBalance: () => request<Balance>('/api/balance'),

  getExpenseReport: (from: string, to: string) =>
    request<ExpenseReport>(
      `/api/reports/expenses?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`,
    ),
};

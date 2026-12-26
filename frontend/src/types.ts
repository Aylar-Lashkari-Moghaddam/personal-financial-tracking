export type TransactionType = 'income' | 'expense';

export interface Transaction {
  id: string;
  type: TransactionType;
  amount_minor: number;
  date: string;
  note: string | null;
  category: string | null;
  created_at: string;
  updated_at: string;
}

export interface TransactionCreate {
  type: TransactionType;
  amount_minor: number;
  date: string;
  note?: string | null;
  category?: string | null;
}

export interface Balance {
  total_income_minor: number;
  total_expense_minor: number;
  balance_minor: number;
}

export interface ExpenseReport {
  from: string;
  to: string;
  items: Transaction[];
  total_expense_minor: number;
}

export interface ErrorEnvelope {
  error: {
    code: string;
    message: string;
    field?: string;
    reason?: string;
  };
}

export type ReportPreset = 'today' | 'week' | 'month' | 'custom';

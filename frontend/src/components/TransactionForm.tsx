import { useEffect, useRef, useState, type FormEvent } from 'react';
import { api, ApiError } from '../api/client';
import { useLocalToday } from '../hooks/useLocalToday';
import { describeError } from '../i18n/errors';
import { useI18n } from '../i18n/I18nContext';
import type { Messages } from '../i18n/messages';
import type { TransactionType } from '../types';
import { isValidIsoDate } from '../utils/dates';
import { parseAmount } from '../utils/money';

interface TransactionFormProps {
  onCreated: () => void;
}

type FormErrorKind =
  | 'amountRequired'
  | 'amountInvalid'
  | 'amountOutOfRange'
  | 'dateRequired'
  | 'noteTooLong'
  | 'categoryTooLong';

type FormError = { kind: FormErrorKind } | { kind: 'api'; error: unknown };

type InputField = 'amount' | 'date' | 'note' | 'category';

const ERROR_INPUT: Record<FormErrorKind, InputField> = {
  amountRequired: 'amount',
  amountInvalid: 'amount',
  amountOutOfRange: 'amount',
  dateRequired: 'date',
  noteTooLong: 'note',
  categoryTooLong: 'category',
};

function formErrorText(error: FormError, t: Messages): string {
  switch (error.kind) {
    case 'amountRequired':
      return t.fieldAmountRequired;
    case 'amountInvalid':
      return t.fieldAmountInvalid;
    case 'amountOutOfRange':
      return t.fieldAmountRange;
    case 'dateRequired':
      return t.fieldDateRequired;
    case 'noteTooLong':
      return t.fieldNoteTooLong;
    case 'categoryTooLong':
      return t.fieldCategoryTooLong;
    case 'api':
      return `${t.saveError} ${describeError(error.error, t)}`;
  }
}

function errorInput(error: FormError | null): InputField | null {
  if (!error) {
    return null;
  }
  if (error.kind !== 'api') {
    return ERROR_INPUT[error.kind];
  }
  if (error.error instanceof ApiError) {
    switch (error.error.field) {
      case 'amount_minor':
        return 'amount';
      case 'date':
        return 'date';
      case 'note':
        return 'note';
      case 'category':
        return 'category';
    }
  }
  return null;
}

export function TransactionForm({ onCreated }: TransactionFormProps) {
  const { t } = useI18n();
  const today = useLocalToday();
  const [type, setType] = useState<TransactionType>('expense');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(today);
  const [dateTouched, setDateTouched] = useState(false);
  const [note, setNote] = useState('');
  const [category, setCategory] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<FormError | null>(null);
  const savingRef = useRef(false);
  const invalidField = errorInput(error);

  useEffect(() => {
    if (!dateTouched) {
      setDate(today);
    }
  }, [today, dateTouched]);

  function clearError() {
    setError((current) => (current ? null : current));
  }

  function chooseType(next: TransactionType) {
    setType(next);
    setError(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (savingRef.current) {
      return;
    }
    setError(null);

    if (!amount.trim()) {
      setError({ kind: 'amountRequired' });
      return;
    }
    const parsed = parseAmount(amount);
    if (!parsed.ok) {
      setError({ kind: parsed.reason === 'out_of_range' ? 'amountOutOfRange' : 'amountInvalid' });
      return;
    }
    if (!isValidIsoDate(date)) {
      setError({ kind: 'dateRequired' });
      return;
    }
    const trimmedNote = note.trim();
    const trimmedCategory = category.trim();
    if (trimmedNote.length > 200) {
      setError({ kind: 'noteTooLong' });
      return;
    }
    if (trimmedCategory.length > 50) {
      setError({ kind: 'categoryTooLong' });
      return;
    }

    savingRef.current = true;
    setSaving(true);
    try {
      await api.createTransaction({
        type,
        amount_minor: parsed.minor,
        date,
        note: trimmedNote || null,
        category: trimmedCategory || null,
      });
      setAmount('');
      setNote('');
      setCategory('');
      onCreated();
    } catch (err) {
      setError({ kind: 'api', error: err });
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  return (
    <section className="panel" aria-labelledby="new-transaction-title">
      <h2 id="new-transaction-title" className="panel-title">
        {t.newTransactionTitle}
      </h2>
      <form className="form" onSubmit={handleSubmit} noValidate>
        <div className="field">
          <span className="field-label">{t.typeLabel}</span>
          <div className="type-toggle" role="group" aria-label={t.typeLabel}>
            <button
              type="button"
              aria-pressed={type === 'income'}
              className={`type-option income${type === 'income' ? ' is-active' : ''}`}
              onClick={() => chooseType('income')}
            >
              {t.typeIncome}
            </button>
            <button
              type="button"
              aria-pressed={type === 'expense'}
              className={`type-option expense${type === 'expense' ? ' is-active' : ''}`}
              onClick={() => chooseType('expense')}
            >
              {t.typeExpense}
            </button>
          </div>
        </div>

        <div className="field-row">
          <div className="field">
            <label className="field-label" htmlFor="tx-amount">
              {t.amountLabel}
            </label>
            <input
              id="tx-amount"
              className="input num"
              dir="ltr"
              type="text"
              inputMode="decimal"
              autoComplete="off"
              placeholder={t.amountPlaceholder}
              value={amount}
              onChange={(event) => {
                setAmount(event.target.value);
                clearError();
              }}
              aria-invalid={invalidField === 'amount'}
              aria-describedby={error ? 'tx-form-error' : undefined}
            />
          </div>
          <div className="field">
            <label className="field-label" htmlFor="tx-date">
              {t.dateLabel}
            </label>
            <input
              id="tx-date"
              className="input"
              type="date"
              value={date}
              onChange={(event) => {
                setDate(event.target.value);
                setDateTouched(true);
                clearError();
              }}
              aria-invalid={invalidField === 'date'}
              aria-describedby={error ? 'tx-form-error' : undefined}
            />
          </div>
        </div>

        <div className="field-row">
          <div className="field">
            <label className="field-label" htmlFor="tx-note">
              {t.noteLabel}
            </label>
            <input
              id="tx-note"
              className="input"
              type="text"
              maxLength={200}
              placeholder={t.notePlaceholder}
              value={note}
              onChange={(event) => {
                setNote(event.target.value);
                clearError();
              }}
              aria-invalid={invalidField === 'note'}
              aria-describedby={error ? 'tx-form-error' : undefined}
            />
          </div>
          <div className="field">
            <label className="field-label" htmlFor="tx-category">
              {t.categoryLabel}
            </label>
            <input
              id="tx-category"
              className="input"
              type="text"
              maxLength={50}
              placeholder={t.categoryPlaceholder}
              value={category}
              onChange={(event) => {
                setCategory(event.target.value);
                clearError();
              }}
              aria-invalid={invalidField === 'category'}
              aria-describedby={error ? 'tx-form-error' : undefined}
            />
          </div>
        </div>

        {error ? (
          <div id="tx-form-error" className="alert alert-error" role="alert" aria-live="polite">
            {formErrorText(error, t)}
          </div>
        ) : null}

        <button type="submit" className="btn btn-primary" disabled={saving}>
          {saving ? t.saving : t.save}
        </button>
      </form>
    </section>
  );
}

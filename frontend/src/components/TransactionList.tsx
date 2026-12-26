import { useRef, useState } from 'react';
import { ApiError } from '../api/client';
import { describeError } from '../i18n/errors';
import { useI18n } from '../i18n/I18nContext';
import type { Transaction } from '../types';
import { formatMinor } from '../utils/money';

interface TransactionListProps {
  items: Transaction[];
  loading: boolean;
  error: unknown;
  onRetry: () => void;
  onDelete: (id: string) => Promise<void>;
}

export function TransactionList({
  items,
  loading,
  error,
  onRetry,
  onDelete,
}: TransactionListProps) {
  const { t, lang } = useI18n();
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<unknown>(null);
  const deletingRef = useRef(false);

  async function handleDelete(id: string) {
    if (deletingRef.current) {
      return;
    }
    deletingRef.current = true;
    setDeletingId(id);
    setActionError(null);
    try {
      await onDelete(id);
      setConfirmingId(null);
    } catch (err) {
      setActionError(err);
      if (err instanceof ApiError && err.code === 'NOT_FOUND') {
        // The row was already removed elsewhere: reconcile the list/totals.
        setConfirmingId(null);
        onRetry();
      }
    } finally {
      deletingRef.current = false;
      setDeletingId(null);
    }
  }

  return (
    <section className="panel" aria-labelledby="transactions-title">
      <div className="section-heading">
        <h2 id="transactions-title" className="panel-title">
          {t.transactionsTitle}
        </h2>
        {loading && items.length > 0 ? (
          <span className="muted small">{t.loading}</span>
        ) : null}
      </div>

      {actionError ? (
        <div className="alert alert-error" role="alert">
          {t.deleteError} {describeError(actionError, t)}
        </div>
      ) : null}

      {!loading && error && items.length > 0 ? (
        <div className="alert alert-error" role="alert">
          <span>
            {t.listLoadError} {describeError(error, t)}
          </span>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onRetry}>
            {t.retry}
          </button>
        </div>
      ) : null}

      {loading && items.length === 0 ? (
        <p className="muted">{t.loading}</p>
      ) : error && items.length === 0 ? (
        <div className="alert alert-error" role="alert">
          <span>
            {t.listLoadError} {describeError(error, t)}
          </span>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onRetry}>
            {t.retry}
          </button>
        </div>
      ) : items.length === 0 ? (
        <p className="empty-state">{t.transactionsEmpty}</p>
      ) : (
        <ul className="tx-list">
          {items.map((item) => {
            const typeLabel = item.type === 'income' ? t.typeIncome : t.typeExpense;
            const sign = item.type === 'income' ? '+' : '−';
            const isConfirming = confirmingId === item.id;
            return (
              <li key={item.id} className="tx-row">
                <span className="tx-date num" dir="ltr">
                  {item.date}
                </span>
                <span className={`badge badge-${item.type}`}>{typeLabel}</span>
                <span className="tx-details">
                  {item.note ? <span className="tx-note">{item.note}</span> : null}
                  {item.category ? <span className="tx-cat">{item.category}</span> : null}
                  {!item.note && !item.category ? <span className="muted">—</span> : null}
                </span>
                <span className={`tx-amount num tx-${item.type}`} dir="ltr">
                  {sign}
                  {formatMinor(item.amount_minor, lang)}
                </span>
                <div className="tx-actions">
                  {isConfirming ? (
                    <div className="confirm-bar" role="group" aria-label={t.confirmDelete}>
                      <span className="confirm-text">{t.confirmDelete}</span>
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        disabled={deletingId === item.id}
                        onClick={() => void handleDelete(item.id)}
                      >
                        {deletingId === item.id ? t.deleting : t.confirmYes}
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        disabled={deletingId === item.id}
                        onClick={() => setConfirmingId(null)}
                      >
                        {t.cancel}
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm btn-delete"
                      onClick={() => {
                        setActionError(null);
                        setConfirmingId(item.id);
                      }}
                    >
                      {t.delete}
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

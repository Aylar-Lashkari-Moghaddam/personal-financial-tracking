import { describeError } from '../i18n/errors';
import { useI18n } from '../i18n/I18nContext';
import type { Balance } from '../types';
import { formatMinor } from '../utils/money';

interface BalanceCardsProps {
  balance: Balance | null;
  loading: boolean;
  error: unknown;
  onRetry: () => void;
}

const EMPTY_BALANCE: Balance = {
  total_income_minor: 0,
  total_expense_minor: 0,
  balance_minor: 0,
};

export function BalanceCards({ balance, loading, error, onRetry }: BalanceCardsProps) {
  const { t, lang } = useI18n();

  if (loading && !balance) {
    return (
      <section aria-label={t.balanceTitle}>
        <h2 className="section-title">{t.balanceTitle}</h2>
        <div className="panel">
          <p className="muted">{t.loading}</p>
        </div>
      </section>
    );
  }

  if (error && !balance) {
    return (
      <section aria-label={t.balanceTitle}>
        <h2 className="section-title">{t.balanceTitle}</h2>
        <div className="alert alert-error" role="alert">
          <span>
            {t.balanceLoadError} {describeError(error, t)}
          </span>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onRetry}>
            {t.retry}
          </button>
        </div>
      </section>
    );
  }

  const values = balance ?? EMPTY_BALANCE;
  const negative = values.balance_minor < 0;

  return (
    <section aria-label={t.balanceTitle}>
      <div className="section-heading">
        <h2 className="section-title">{t.balanceTitle}</h2>
        {loading ? <span className="muted small">{t.loading}</span> : null}
      </div>
      {error ? (
        <div className="alert alert-error" role="alert">
          <span>
            {t.balanceLoadError} {describeError(error, t)}
          </span>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onRetry}>
            {t.retry}
          </button>
        </div>
      ) : null}
      <div className="stats-grid">
        <article className={`stat-card stat-balance${negative ? ' is-negative' : ''}`}>
          <span className="stat-label">{t.balance}</span>
          <span className="stat-value num" dir="ltr">
            {formatMinor(values.balance_minor, lang)}
          </span>
        </article>
        <article className="stat-card stat-income">
          <span className="stat-label">{t.totalIncome}</span>
          <span className="stat-value num" dir="ltr">
            {formatMinor(values.total_income_minor, lang)}
          </span>
        </article>
        <article className="stat-card stat-expense">
          <span className="stat-label">{t.totalExpense}</span>
          <span className="stat-value num" dir="ltr">
            {formatMinor(values.total_expense_minor, lang)}
          </span>
        </article>
      </div>
    </section>
  );
}

import { useCallback, useEffect, useState } from 'react';
import { api, openSessionStream } from './api/client';
import { BalanceCards } from './components/BalanceCards';
import { ReportPanel } from './components/ReportPanel';
import { TransactionForm } from './components/TransactionForm';
import { TransactionList } from './components/TransactionList';
import { useI18n } from './i18n/I18nContext';
import type { Balance, Transaction } from './types';

export default function App() {
  const { t, toggleLanguage } = useI18n();
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [balance, setBalance] = useState<Balance | null>(null);
  const [loading, setLoading] = useState(true);
  const [transactionsError, setTransactionsError] = useState<unknown>(null);
  const [balanceError, setBalanceError] = useState<unknown>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const refresh = useCallback(() => {
    setRefreshKey((key) => key + 1);
  }, []);

  // One presence stream per open tab; EventSource reconnects on its own and
  // closing the tab disconnects it so the launcher watchdog can stop the app.
  useEffect(() => {
    const stream = openSessionStream();
    return () => stream.close();
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    // allSettled so one failed endpoint does not hide the other's fresh data.
    void Promise.allSettled([api.listTransactions(), api.getBalance()]).then(
      ([transactionsResult, balanceResult]) => {
        if (cancelled) {
          return;
        }
        if (transactionsResult.status === 'fulfilled') {
          setTransactions(transactionsResult.value);
          setTransactionsError(null);
        } else {
          setTransactionsError(transactionsResult.reason);
        }
        if (balanceResult.status === 'fulfilled') {
          setBalance(balanceResult.value);
          setBalanceError(null);
        } else {
          setBalanceError(balanceResult.reason);
        }
        setLoading(false);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [refreshKey]);

  const handleDelete = useCallback(
    async (id: string) => {
      await api.deleteTransaction(id);
      setTransactions((current) => current.filter((item) => item.id !== id));
      refresh();
    },
    [refresh],
  );

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M4 20V10" />
              <path d="M10 20V4" />
              <path d="M16 20v-7" />
              <path d="M2 20h20" />
            </svg>
          </span>
          <div>
            <h1>{t.appTitle}</h1>
            <p className="app-subtitle">{t.appSubtitle}</p>
          </div>
        </div>
        <button
          type="button"
          className="lang-btn"
          onClick={toggleLanguage}
          aria-label={t.languageToggleAria}
        >
          {t.languageToggle}
        </button>
      </header>

      <main className="app-main">
        <BalanceCards
          balance={balance}
          loading={loading}
          error={balanceError}
          onRetry={refresh}
        />

        <div className="two-col">
          <TransactionForm onCreated={refresh} />
          <ReportPanel refreshKey={refreshKey} />
        </div>

        <TransactionList
          items={transactions}
          loading={loading}
          error={transactionsError}
          onRetry={refresh}
          onDelete={handleDelete}
        />
      </main>

      <footer className="app-footer">
        <span>{t.footerNote}</span>
        <span aria-hidden="true"> · </span>
        <span>{t.currencyNote}</span>
      </footer>
    </div>
  );
}

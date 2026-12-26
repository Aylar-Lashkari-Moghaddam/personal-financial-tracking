import { useEffect, useState } from 'react';
import { api } from '../api/client';
import { useLocalToday } from '../hooks/useLocalToday';
import { describeError } from '../i18n/errors';
import { useI18n } from '../i18n/I18nContext';
import type { Messages } from '../i18n/messages';
import type { ExpenseReport, ReportPreset } from '../types';
import { getPresetRangeFromIso, isValidIsoDate } from '../utils/dates';
import { formatMinor } from '../utils/money';

interface ReportPanelProps {
  refreshKey: number;
}

type ReportError =
  | { kind: 'range'; missing?: boolean }
  | { kind: 'api'; error: unknown };

const PRESETS: { id: ReportPreset; labelKey: keyof Messages }[] = [
  { id: 'today', labelKey: 'presetToday' },
  { id: 'week', labelKey: 'presetWeek' },
  { id: 'month', labelKey: 'presetMonth' },
  { id: 'custom', labelKey: 'presetCustom' },
];

function reportErrorText(error: ReportError, t: Messages): string {
  if (error.kind === 'range') {
    return error.missing ? t.errDateRequired : t.errDateRange;
  }
  return `${t.reportLoadError} ${describeError(error.error, t)}`;
}

export function ReportPanel({ refreshKey }: ReportPanelProps) {
  const { t, lang } = useI18n();
  const today = useLocalToday();
  const [preset, setPreset] = useState<ReportPreset>('today');
  // Until the user edits custom dates, they follow `today` (even across midnight).
  const [customFrom, setCustomFrom] = useState(today);
  const [customTo, setCustomTo] = useState(today);
  const [customTouched, setCustomTouched] = useState(false);
  const [report, setReport] = useState<ExpenseReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<ReportError | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const displayedFrom = customTouched ? customFrom : today;
  const displayedTo = customTouched ? customTo : today;
  const activeFrom = preset === 'custom' ? displayedFrom : '';
  const activeTo = preset === 'custom' ? displayedTo : '';

  useEffect(() => {
    let cancelled = false;

    async function loadReport() {
      let from: string;
      let to: string;

      if (preset === 'custom') {
        from = activeFrom;
        to = activeTo;
        if (!isValidIsoDate(from) || !isValidIsoDate(to)) {
          setReport(null);
          setError({ kind: 'range', missing: true });
          setLoading(false);
          return;
        }
        if (from > to) {
          setReport(null);
          setError({ kind: 'range' });
          setLoading(false);
          return;
        }
      } else {
        const range = getPresetRangeFromIso(preset, today);
        from = range.from;
        to = range.to;
      }

      setLoading(true);
      setError(null);
      try {
        const data = await api.getExpenseReport(from, to);
        if (!cancelled) {
          setReport(data);
        }
      } catch (err) {
        if (!cancelled) {
          setReport(null);
          setError({ kind: 'api', error: err });
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadReport();
    return () => {
      cancelled = true;
    };
  }, [preset, activeFrom, activeTo, today, refreshKey, reloadKey]);

  function selectPreset(next: ReportPreset) {
    if (next === preset) {
      // Re-clicking the active preset forces a fresh fetch (e.g. external data changes).
      setReloadKey((key) => key + 1);
      return;
    }
    setPreset(next);
  }

  function updateCustomFrom(value: string) {
    if (!customTouched) {
      setCustomTo(today);
      setCustomTouched(true);
    }
    setCustomFrom(value);
  }

  function updateCustomTo(value: string) {
    if (!customTouched) {
      setCustomFrom(today);
      setCustomTouched(true);
    }
    setCustomTo(value);
  }

  return (
    <section className="panel" aria-labelledby="report-title">
      <div className="section-heading">
        <h2 id="report-title" className="panel-title">
          {t.reportTitle}
        </h2>
        <span className="muted small">{t.reportOnlyExpensesNote}</span>
      </div>

      <div className="chip-row" role="group" aria-label={t.reportTitle}>
        {PRESETS.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={preset === item.id}
            className={`chip${preset === item.id ? ' is-active' : ''}`}
            onClick={() => selectPreset(item.id)}
          >
            {t[item.labelKey]}
          </button>
        ))}
      </div>

      {preset === 'custom' ? (
        <div className="field-row report-dates">
          <div className="field">
            <label className="field-label" htmlFor="report-from">
              {t.fromLabel}
            </label>
            <input
              id="report-from"
              className="input"
              type="date"
              value={displayedFrom}
              onChange={(event) => updateCustomFrom(event.target.value)}
            />
          </div>
          <div className="field">
            <label className="field-label" htmlFor="report-to">
              {t.toLabel}
            </label>
            <input
              id="report-to"
              className="input"
              type="date"
              value={displayedTo}
              onChange={(event) => updateCustomTo(event.target.value)}
            />
          </div>
        </div>
      ) : null}

      {error ? (
        <div className="alert alert-error" role="alert">
          <span>{reportErrorText(error, t)}</span>
          {error.kind === 'api' ? (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setReloadKey((key) => key + 1)}
            >
              {t.retry}
            </button>
          ) : null}
        </div>
      ) : null}

      {loading ? (
        <p className="muted">{t.loading}</p>
      ) : report ? (
        <>
          <div className="report-summary">
            <div>
              <span className="stat-label muted">{t.reportTotal}</span>
              <span className="report-total num" dir="ltr">
                {formatMinor(report.total_expense_minor, lang)}
              </span>
            </div>
            <div className="report-range">
              <span className="stat-label muted">{t.reportRange}</span>
              <span className="num range-pill" dir="ltr">
                {report.from} — {report.to}
              </span>
            </div>
          </div>

          {report.items.length === 0 ? (
            <p className="empty-state">{t.reportEmpty}</p>
          ) : (
            <ul className="report-list">
              {report.items.map((item) => (
                <li key={item.id} className="report-row">
                  <span className="tx-date num" dir="ltr">
                    {item.date}
                  </span>
                  <span className="tx-details">
                    {item.note ? <span className="tx-note">{item.note}</span> : null}
                    {item.category ? <span className="tx-cat">{item.category}</span> : null}
                    {!item.note && !item.category ? <span className="muted">—</span> : null}
                  </span>
                  <span className="report-amount num" dir="ltr">
                    {formatMinor(item.amount_minor, lang)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </>
      ) : null}
    </section>
  );
}

# PFT v1 QA Report

## Status
- Completed (Build phase review, 2026-12-25)

## Summary
- Build/phase: Build phase — PFT v1 (transactions, balance, expense reports, delete, fa/en + RTL, error handling, local SQLite)
- Date: 2026-12-25
- Reviewers: independent `pft-qa` static review + follow-up delta review; verification executed by the main agent
- Result: **PASS** — 42 acceptance criteria (`AC-*`), `EC-1..EC-15`, and `NFR-1..NFR-6` pass; no high- or medium-severity defects. An independent follow-up delta review confirmed all fixes and maintained the PASS verdict. Post-review hardening on 2026-12-25 fixed the remaining low/medium risks (see [Addendum](#addendum-post-review-hardening-2026-12-25)).

### Verification basis
1. **Backend tests:** `backend/.venv/Scripts/python.exe -m pytest -q` (run from `backend/`) → **43 passed**, 1 harmless `StarletteDeprecationWarning` (httpx with `TestClient`). Covers create validation, unknown fields/query params, delete/404, balance math, inclusive report ranges, leap days, storage/directory failure envelopes with CORS, ordering.
2. **Frontend build:** `cmd /c npm run build` (run from `frontend/`) → `tsc --noEmit && vite build` passes (Vite 8.4.6, 26 modules).
3. **Live browser verification** (Chromium, frontend `http://127.0.0.1:5173`, backend `http://127.0.0.1:8000`, isolated temp SQLite via `PFT_DB_PATH`):
   - fa/RTL and en/LTR loads, language toggle + persistence (`localStorage` key `pft.language`), `<html lang dir>` and document title sync.
   - Create expense `1250.50` → `amount_minor: 125050`; create income `5000`; balance/totals/list/report updated.
   - Report presets Today / This Week (rolling 7 days) / This Month / Custom inclusive; inverted range message; empty range 0.00 + empty state.
   - Delete: confirmation bar, Cancel keeps row, confirm removes and refreshes totals/report/list; external delete then UI delete → localized 404 + list reconciles.
   - Validation: empty amount, invalid format/decimals, over-max (`10000000`), Persian digits (`۱٬۲۵۰٫۵۰` stored as `125050`).
   - Mixed-language note/category rendered in both directions; currency note + local-only footer.
   - Double-submit same tick creates exactly one row.
   - Backend stopped → localized error states on balance, report, and transactions, each with working Retry; recovers after backend restart.
   - No console errors on normal flows; no horizontal overflow at 912px viewport.

---

## Acceptance criteria results

### Transactions (spec §10.1)
| Criterion | Result | Evidence | Notes |
|---|---|---|---|
| AC-T01 | PASS | Live income 5000 created and listed (`amount_minor`); `tests/test_transactions.py` | |
| AC-T02 | PASS | Live expense 1250.50 → `amount_minor: 125050`; `tests/test_transactions.py` | |
| AC-T03 | PASS | Missing `type`/`amount_minor`/`date` → 422 `VALIDATION_ERROR`; UI empty amount → localized `fieldAmountRequired` | |
| AC-T04 | PASS | API rejects `0`, `-5`, `"100"`, `10.5`, `true`; UI validates amount text with localized messages | |
| AC-T05 | PASS | API rejects `25-12-2026`, `2026-13-01`, `2026-02-30`; leap-day tests; UI empty/invalid date → localized message | |
| AC-T06 | PASS | API `type=transfer` → 422 field `type`; UI only offers income/expense buttons | |
| AC-T07 | PASS | Note/category omitted → `null`; whitespace-only → `null`; UI sends `null` for blank | |
| AC-T08 | PASS | 201-char note / 51-char category → 422; UI maxLength + pre-check with localized messages | |
| AC-T09 | PASS | Row appears in list after save via refetch; live verified | |
| AC-T10 | PASS | Re-open DB/app returns saved rows (`test_transactions.py`); data survives live reload and backend restart | |

### Balance (spec §10.2)
| Criterion | Result | Evidence | Notes |
|---|---|---|---|
| AC-B01 | PASS | `BalanceCards` renders balance, total income, total expense | |
| AC-B02 | PASS | Empty DB → 0.00 for all three + localized empty states; `tests/test_balance.py` | |
| AC-B03 | PASS | Income 5000 → total income and balance +5000 | |
| AC-B04 | PASS | Expense 1250.50 → total expense +1250.50, balance −1250.50 | |
| AC-B05 | PASS | `balance = income − expense` computed in service (never stored); mixed-set test | |
| AC-B06 | PASS | Negative balance rendered with negative styling, no crash | |
| AC-B07 | PASS | Integer minor units end-to-end (`StrictInt`, DB `INTEGER`, integer arithmetic/formatting) | |

### Expense reports (spec §10.3)
| Criterion | Result | Evidence | Notes |
|---|---|---|---|
| AC-R01 | PASS | Today / This Week / This Month / Custom controls; live presets verified | |
| AC-R02 | PASS | SQL filters `type='expense'`; income excluded in tests and live | |
| AC-R03 | PASS | Report shows filtered items + `total_expense_minor` for range | |
| AC-R04 | PASS | `today..today`; only expenses with today's local date | |
| AC-R05 | PASS | First..last day of current month; boundary-day expense included | |
| AC-R06 | PASS | Inclusive `date >= from AND date <= to`; live custom range includes 2026-12-25 | |
| AC-R07 | PASS | `from > to` → UI localized message, API 422 field `from`; backend guard present | |
| AC-R08 | PASS | `from == to` allowed; backend single-day test; frontend rejects only strict `>` | |
| AC-R09 | PASS | Empty range → total 0.00 + localized empty state | |

### Bilingual / RTL (spec §10.4)
| Criterion | Result | Evidence | Notes |
|---|---|---|---|
| AC-L01 | PASS | Language toggle fa↔en | |
| AC-L02 | PASS | Persisted in `localStorage` (`pft.language`); survives reload | |
| AC-L03 | PASS | `html lang=fa dir=rtl`; key screens visually checked | |
| AC-L04 | PASS | `html lang=en dir=ltr` after toggle | |
| AC-L05 | PASS | Validation and runtime errors localized in active language; visible errors re-resolve live on language switch | |
| AC-L06 | PASS | All UI copy via typed catalog (`fa` typed against `en`); no raw keys or hard-coded sentences | |

### Error handling / robustness (spec §10.5)
| Criterion | Result | Evidence | Notes |
|---|---|---|---|
| AC-E01 | PASS | Invalid inputs rejected without crash; backend-down yields safe error states | |
| AC-E02 | PASS | Failed save/load shows localized message/panel with Retry; no silent failure | |
| AC-E03 | PASS | Envelope `{error:{code,message,field?}}` for 404/405/422/500; client parses and localizes | |
| AC-E04 | PASS | Delete missing id → 404 `NOT_FOUND` (field `id`); UI shows localized not-found message | |

### Separation / local-only (spec §10.6)
| Criterion | Result | Evidence | Notes |
|---|---|---|---|
| AC-A01 | PASS | Separate `frontend/` (React+Vite+TS) and `backend/` (FastAPI) folders, deps, run commands | |
| AC-A02 | PASS | Bound to `127.0.0.1`; no external URLs/CDNs | |
| AC-A03 | PASS | Local SQLite file (`backend/data/pft.sqlite3`, gitignored; `PFT_DB_PATH` override) | |

### Delete (spec §10.7)
| Criterion | Result | Evidence | Notes |
|---|---|---|---|
| AC-D01 | PASS | Delete → inline confirmation → confirm removes; Cancel keeps row | |
| AC-D02 | PASS | After delete, row removed and balance/totals/report refreshed | |
| AC-D03 | PASS | Guards prevent duplicate delete; missing id → localized 404, no crash, list reconciles | |

### Edge cases (spec §11) — all PASS
| ID | Result | Evidence |
|---|---|---|
| EC-1 | PASS | `10.5` → `1050` minor; formatted consistently |
| EC-2 | PASS | UI regex allows ≤2 decimals; backend rejects float/string; no silent rounding |
| EC-3 | PASS | `0`/negative rejected both sides |
| EC-4 | PASS | Max `999_999_999` enforced both sides; `1_000_000_000` rejected with dedicated range message |
| EC-5 | PASS | `2024-02-29` accepted; `2025-02-29` rejected |
| EC-6 | PASS | `from == to` accepted (backend test) |
| EC-7 | PASS | `from > to` rejected (UI localized + backend 422) |
| EC-8 | PASS | Empty DB shows zeros + empty states |
| EC-9 | PASS | Range with income only → no expense items, total 0 |
| EC-10 | PASS | Persian/mixed note/category rendered in fa/en and RTL/LTR |
| EC-11 | PASS | Whitespace-only note/category → `null` |
| EC-12 | PASS | Restart/reload keeps data and totals consistent |
| EC-13 | PASS | Backend unavailable → localized error states with Retry; no crash/blank |
| EC-14 | PASS | Double submit in same tick creates one row (`savingRef` + disabled button) |
| EC-15 | PASS | Local-date ISO `YYYY-MM-DD` only; no UTC conversion; untouched default date refreshed after save |

### Non-functional requirements (spec §12) — all PASS
- **NFR-1** local-only ✓; **NFR-2** frontend/backend separation with `api → services → db` ✓; **NFR-3** readable/modular ✓; **NFR-4** backend tests cover validation, balance, reports, errors, delete, storage failure ✓; **NFR-5** no secrets/tokens ✓; **NFR-6** labels, focus-visible, `role="alert"`, `aria-invalid`/`aria-describedby`, Enter submits ✓.
- **Out-of-scope check:** no edit feature, no auth, no budgets/charts/export/multi-currency.
- **Approved decisions §13:** all implemented (tech stack, delete with confirmation, no edit, ISO date + local presets + inclusive ranges, rolling 7-day week, integer `amount_minor`, UI-only currency note, unknown fields/query params rejected, list ordering `date DESC, created_at DESC, rowid DESC`).

---

## Defects

None open at high or medium severity. The initial independent review found 7 low-severity observations and 1 info item; fixes were applied and re-reviewed:

| ID | Sev | Observation | Status |
|---|---|---|---|
| OBS-1 | Low | Unhandled 500 (e.g., SQLite failure) bypassed CORS, so browser showed network-error copy | **Resolved** — `db_session` converts `sqlite3.Error` and `OSError` (connect/init/operation/commit) to `ApiError(500, "INTERNAL_ERROR")` with local logging; regression tests assert safe envelope + CORS header for both SQLite and directory failures |
| OBS-2 | Low | Report panel had no Retry on API error | **Resolved** — report error alert has its own Retry; live verified recovery |
| OBS-3 | Low | Stale list after failed refresh/external delete; delete 404 left stale row | **Resolved** — stale-data error banner with Retry; delete `NOT_FOUND` triggers reconciliation refresh and localized message |
| OBS-4 | Low | Form errors stored as resolved strings; stale language after switch; unused catalog keys | **Resolved** — structured errors resolved at render; API save errors prefixed; unused keys removed; live verified fa↔en switch |
| OBS-5 | Low | Coarse validation mapping; "minor units" jargon in copy | **Resolved (UI)** — dedicated out-of-range message (now also for negative amounts), de-jargoned copy, backend `from`/`to` still share one localized message (acceptable; normally unreachable from UI) |
| OBS-6 | Low | Persian/Arabic-Indic digits and separators rejected | **Resolved** — input normalized before parsing; `۱٬۲۵۰٫۵۰` → `125050` |
| OBS-7 | Low | First-paint language flash, incomplete ARIA tab/radio patterns, `aria-invalid` on all fields, stale form error, default date mount-time | **Resolved** — pre-render lang/dir/title sync, `role="group"`+`aria-pressed`, per-field `aria-invalid`/`aria-describedby`, clear error on type change, refresh untouched date after save |
| OBS-8 | Info | No frontend automated tests; backend lacked storage-failure/same-date ordering tests | **Partially resolved** — backend tests added (43 total); frontend still verified by build + live browser checks only |

### Follow-up delta review (post-fix)
The re-review found no blocking defects and no acceptance-criterion regressions. Minor delta items and resolution:

| ID | Sev | Finding | Resolution |
|---|---|---|---|
| N-1 | Low | Non-SQLite connect failure (e.g., `mkdir` `PermissionError`) still escaped to the CORS-less generic 500 handler | **Fixed** — connect path catches `(sqlite3.Error, OSError)`; new test `test_directory_failure_returns_safe_structured_500_with_cors` (43 tests pass) |
| N-2 | Low | Typed negative amount (`-5`) showed the format message instead of the greater-than-zero/range message | **Fixed** — well-formed negative input maps to `out_of_range`; live verified `-5` → Persian range message |
| N-3 | Info | Prepaint language sync runs at the top of the deferred module, not inline in `<head>`; a theoretical short RTL/title flash on `en` reload remains | **Accepted residual** (not observed live; dev-only/theoretical) |
| N-4 | Info | 404 delete notice stays visible until the next delete-button click (no dismiss control) | **Accepted** — keeps the explanation for the vanished row visible; low polish item |

### Residual notes (non-blocking, low)
- Frontend has no automated unit/e2e suite (NFR-4 only requires backend tests; main coverage gap). Best first candidates: `parseAmount` (normalization, format vs out_of_range boundaries), `getPresetRange`/`isValidIsoDate`, `describeError`/`formErrorText` mapping.
- Backend error mapping is field-based; API-only malformed `from`/`to` share one date-range message and non-UI non-string `note` shows the "too long" text. Not reachable via normal UI validation.
- `/api/health` is the health endpoint; unknown routes/methods return structured 404/405 envelopes via the API allowlist/handlers.
- Dev-server HMR briefly served a stale messages module while editing (dev-only artifact resolved by restarting Vite; production build unaffected).

---

## Residual risks
1. Frontend regressions in `money.ts`/`dates.ts`/i18n mappings would not be caught automatically (no frontend test runner).
2. Report custom range with API-only malformed values (`from`/`to`) maps to the single date-range message rather than a field-specific one; not reachable through normal UI validation.
3. Backend error mapping is field-based (`field` in the envelope), so non-UI API clients sending e.g. non-string `note` receive the "too long" localized text; server error codes/messages remain correct and structured.
4. Theoretical short RTL/document-title flash on an `en` reload before the module script executes (N-3); never observed live.
5. Delete-404 notice has no dismiss control and remains visible until the next delete click (N-4); purely cosmetic.

## How to re-verify
```powershell
# Backend tests
cd backend
.\.venv\Scripts\python.exe -m pytest -q

# Frontend tests + build
cd ..\frontend
cmd /c npm test
cmd /c npm run build

# Run
cd ..\backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
cd ..\frontend
cmd /c npm run dev
```

---

## Addendum: post-review hardening (2026-12-25)

An independent source review after the PASS report found several low/medium issues. All were fixed and verified; no original acceptance-criterion behavior was removed.

### Findings fixed

| ID | Sev | Finding | Fix |
|---|---|---|---|
| H-1 | Medium | Date presets/defaults were frozen at mount: leaving the app open past local midnight left "Today" (and the form's default date) on the previous day; re-clicking the active preset did nothing | Added `frontend/src/hooks/useLocalToday.ts` (re-syncs at local midnight, on window focus, and on visibility change). `TransactionForm` refreshes its untouched date; `ReportPanel` recalculates presets and untouched custom dates, and clicking the active preset forces a fresh fetch. Pure date/midnight helpers covered by tests |
| H-2 | Medium | Unexpected non-SQLite/storage 500s escaped the CORS layer, so the browser showed a network error instead of the safe server error | Added `SafeUnhandledErrorMiddleware` inside the CORS layer in `backend/app/main.py`; renders `500 INTERNAL_ERROR` with CORS headers and logs details locally only. Regression test `test_unexpected_exception_returns_safe_500_with_cors` |
| H-3 | Medium | `npm run preview` served the production build on port `4173`, which the backend CORS allowlist rejected | Added `localhost:4173` / `127.0.0.1:4173` to the allowlist, pinned preview host/port in `vite.config.ts`; tests for allowed preview origins and rejected unknown origin |
| H-4 | Low | Report date validation errors (`from`/`to`) all mapped to "From date must be earlier than or equal to To date", even for missing or malformed dates | Backend adds optional `reason` (`missing`, `invalid_date`, `inverted_range`) to the error envelope; frontend `ApiError`/`describeError` maps reasons to the correct localized message; backend + frontend tests |
| H-5 | Low | Initial load used `Promise.all`, so one failing endpoint discarded fresh data from the other | `App.tsx` uses `Promise.allSettled` with separate `transactionsError` / `balanceError` states and per-section Retry/stale-data notices |
| H-6 | Low | `formatMinor` formatted `minor / 100`, using floating-point division for money display | `formatMinor` now splits minor units with BigInt integer division and localizes major/fraction digits via `Intl.NumberFormat` parts; tests cover en/fa, negative values below one unit, and `Number.MAX_SAFE_INTEGER` |
| H-7 | Low | Validation error text stayed visible while the user edited inputs; `isValidIsoDate` rejected years `0001`–`0099` that the backend accepts | Form clears stale errors on input change; date validation refactored with `setFullYear` (years `0001`–`9999`, year `0000` rejected, padded ISO output); tests added |
| H-8 | Medium (gap) | No frontend automated tests (residual risk #1) | Added Vitest (`npm test`) with 23 tests for money parsing/formatting, date presets/validation/midnight delay, and error-message mapping |

### Verification after hardening
- **Backend:** `backend/.venv/Scripts/python.exe -m pytest -q` → **46 passed** (1 harmless `StarletteDeprecationWarning`).
- **Frontend tests:** `cmd /c npm test` → **23 passed** (3 files: `money.test.ts`, `dates.test.ts`, `errors.test.ts`).
- **Frontend build:** `cmd /c npm run build` → `tsc --noEmit && vite build` passes (27 modules).
- **Docs:** count corrected to **42** `AC-*` criteria (previous "48" mistakenly included NFRs); architecture, README, changelog, and QA report updated.

### Residual risks after hardening
1. Frontend tests cover pure logic (money, dates, error mapping); there are still no DOM/component or end-to-end browser tests, so component wiring (`App`, hooks, form/list effects) is verified by type-check/build and manual flows.
2. Backend error mapping is field-based; non-UI non-string `note` still maps to the "too long" localized text (server message/envelope remain structured and correct).
3. Theoretical short RTL/document-title flash on an `en` reload before the module script executes (N-3).
4. Delete-404 notice has no dismiss control and remains visible until the next delete-button click (N-4); cosmetic.
5. H-4's `reason` handling is additive; older clients ignoring `reason` still see the generic date-range message for `from`/`to` validation errors.

---

## Addendum: one-click launcher + auto-stop (2026-12-25)

Local UX automation requested by the supervisor; no change to v1 domain contract or acceptance criteria.

### What was added
- **Launcher:** `start-pft.bat` (runs `scripts/start-pft.ps1`) starts backend + frontend hidden, waits for readiness, starts the watchdog, and opens `http://127.0.0.1:5173`; `stop-pft.bat` stops watchdog + PFT services; shared helpers in `scripts/pft-processes.ps1`; desktop shortcut `PFT.lnk`.
- **Presence backend:** `app/services/session_tracker.py` (thread-safe in-memory set of live streams), `app/api/session.py`:
  - `GET /api/session/status` → `{ "active_clients": n }`
  - `GET /api/session/stream` → `text/event-stream` SSE, one connection per open app tab, ping every 2s; disconnect removes the client.
- **Presence frontend:** `openSessionStream()` in `src/api/client.ts`; `App.tsx` `useEffect` keeps one `EventSource` per tab and closes it on unmount/tab close.
- **Watchdog:** `scripts/watch-pft.ps1` (PID recorded in `logs\watchdog.pid`, verified by command line before stopping, removed on exit). Polls `/api/session/status` every 1s; after at least one active tab has been seen, stops both services when `active_clients` stays 0 for 6 seconds. Exits quietly if the backend is stopped manually.

### Verification
- Backend: `pytest -q` → **50 passed** (46 + 4 new session tests; 1 harmless `httpx`/`TestClient` warning).
- Frontend: `npm test` → **23 passed**; `npm run build` → passed (27 modules).
- Live E2E in Chromium against fresh services started via `start-pft.bat -NoBrowser`:
  - status `0` with no tab; `1` after opening the app tab and still `1` 9s later;
  - after page reload: `1` again, app intact and running 9s later;
  - two tabs → `2`; closing one → `1` and still running 9s later;
  - closing the last tab → both ports closed automatically, watchdog PID file removed, watchdog exited;
  - `stop-pft.bat` while running → services and watchdog stopped, PID file removed; second run reports "not running".

### Notes / residual behavior
- Auto-stop is active only when started through the launcher (watchdog); manual dev mode (`uvicorn` + `npm run dev`) keeps running until Ctrl+C.
- A browser discarding a long-idle background tab drops its presence stream and counts as closing the tab; relaunch via the shortcut restarts everything.
- Background/hidden tabs keep their SSE connection (no dependence on JS timers), so switching tabs or windows does not stop the app.
- If services are already running (manual launch or a previous session), `start-pft.bat` reuses them, attaches a watchdog only if none is running, and opens the browser. With an older backend that lacks `/api/session/status`, the watchdog exits quietly after ~5 seconds and the services keep running as before.
- During E2E, the first test run found old servers from the hardening session still listening; they were stopped with `stop-pft.bat` before the fresh auto-stop run.

## Addendum: desktop shortcut icon + favicon (2026-12-26)

Cosmetic launcher addendum; no application logic changed.

- `scripts/build-pft-icon.ps1` generates `frontend/public/pft-icon.ico` (multi-size ICO, pure PowerShell + `System.Drawing`) and a preview sheet in `logs/pft-icon-preview.png`.
- The desktop shortcut `PFT.lnk` now has `IconLocation` = `frontend\public\pft-icon.ico,0`; target, working directory, window style and description unchanged.
- `frontend/index.html` links the same icon as the browser favicon.
- Verified: the ICO decodes as 32x32 (size 61,600 bytes after smoothing the gloss highlight), frontend build passes, the live app tab fetches `/pft-icon.ico` with `200 image/x-icon`, and closing the tab still auto-stops both services.

## Addendum: requirements compliance check (2026-12-27)

- **Verdict:** PASS — all supervisor requirements are implemented and verified; full requirement-to-evidence matrix in `docs/requirements-checklist.md`.
- **Compliance additions:**
  - `opencode.json` with instruction loading (`AGENT.md`, spec, architecture) and 34 ordered permission rules (`allow`/`deny`/`ask` for read, edit, shell, skill, webfetch, websearch) protecting `backend/data`, `.env*`, logs, `.git`, dependencies/build output, and destructive shell actions.
  - Custom project skills `.opencode/skills/pft-windows-launcher/SKILL.md` and `.opencode/skills/pft-release-check/SKILL.md`.
  - Scoped permission frontmatter for `pft-analyst`, `pft-builder`, and `pft-qa` agents.
  - `docs/requirements-checklist.md` and updated README/AGENT/architecture docs.
- **Verification (2026-12-27):**
  - Backend `pytest -q`: **50 passed** (1 harmless Starlette/httpx deprecation warning).
  - Frontend `npm test`: **23 passed**; `npm run build`: **passed** (27 modules).
  - Live API smoke on an isolated temporary SQLite DB (`PFT_DB_PATH`, port 8011; user DB untouched): **19/19 checks passed** — create income 10050 and expense 2500 (201), list (2), derived balance (income 10050 / expense 2500 / balance 7550), Today report (1 expense, total 2500), validation errors for zero/negative/decimal amount, invalid type, invalid calendar date, extra field (all 422 VALIDATION_ERROR), inverted custom range (422, reason `inverted_range`), missing delete id (404 NOT_FOUND), delete expense (204) followed by updated balance (10050) and empty report (total 0), and persistence of the remaining income after backend restart.
  - Archify diagram artifact present and linked (936,954 bytes interactive HTML/SVG); 3 project agents and 2 custom `SKILL.md` skills present with valid frontmatter.
- **Residual notes:** shell permission rules are guardrails on scanned command text, not an OS sandbox; the real DB remained untracked/untouched during verification.

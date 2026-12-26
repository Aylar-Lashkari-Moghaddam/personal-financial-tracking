# Changelog

All notable changes to the Personal Financial Tracking (PFT) project are recorded here.

## 2026-12-27 - Requirements compliance: agent permissions, project skills, checklist

### Added
- `opencode.json`: OpenCode project config that loads `AGENT.md`, `docs/spec.md`, and `docs/architecture.md`, and defines ordered `allow`/`deny`/`ask` permission rules for `read`, `edit`, `shell`, `skill`, `webfetch`, and `websearch`. Denies agent access to `backend/data` (real DB), `.env*`, writes to `logs/`, `.git/`, `backend/.venv/`, `frontend/node_modules/`, `frontend/dist/`, and blocks force push, hard reset/clean, recursive deletes, disk format, and shutdown via shell.
- Project-specific skills with `SKILL.md`:
  - `.opencode/skills/pft-windows-launcher/SKILL.md` - start/stop scripts, desktop shortcut, SSE presence stream, and auto-stop watchdog verification/troubleshooting.
  - `.opencode/skills/pft-release-check/SKILL.md` - pre-commit/pre-push checks: tests, build, privacy scan, remote tree verification.
- `docs/requirements-checklist.md`: requirement-to-evidence matrix covering product goal, engineering/agent/skill/permission requirements, workflow phases, and verification runs.

### Changed
- `.opencode/agents/pft-analyst.md`, `pft-builder.md`, `pft-qa.md`: permission frontmatter tightened to scoped deltas over global rules (analyst docs-only edits with no shell; builder no git shell and asks for deletes; QA read-only with shell ask), avoiding broad agent `allow` rules overriding global denies.
- `README.md`, `AGENT.md`, `docs/architecture.md`: documented `opencode.json`, custom skills, requirements checklist, and agent control-plane permissions; clarified Archify JSON metadata is local-only/gitignored while the diagram HTML is tracked.
- `docs/architecture.md` section 13 checklist updated to include the OpenCode config/agents/skills guardrails.
- `docs/qa-report.md`: added requirements compliance addendum.

### Verification (2026-12-27)
- Backend: `.venv\Scripts\python.exe -m pytest -q` -> **50 passed** (1 harmless Starlette/httpx deprecation warning).
- Frontend: `npm test` -> **23 passed** (3 files); `npm run build` -> **passed** (tsc + Vite, 27 modules).
- Live API smoke (temp SQLite via `PFT_DB_PATH`, port 8011, user DB untouched): **19/19 checks passed** - create income/expense, list, derived balance, Today expense report, zero/negative/decimal/type/date/extra-field validation errors, inverted range, missing delete 404, delete 204 with refreshed balance/report empty state, and persistence after backend restart.
- `opencode.json` valid JSON with 34 ordered permission rules; 3 project agents and 2 custom project skills (`SKILL.md`) validated.

## 2026-12-26 - Desktop shortcut icon + app favicon

### Added
- `scripts/build-pft-icon.ps1`: pure Windows PowerShell + `System.Drawing` generator (no extra dependencies) that draws a 512px brand icon — rounded-square indigo-to-sky gradient, the in-app three-bar chart mark with baseline, and a gold coin accent — and writes a multi-size `frontend/public/pft-icon.ico` (256/128/64/48/32/24/16, PNG-compressed entries). Also writes a preview sheet to `logs/pft-icon-preview.png`.
- Desktop shortcut `PFT.lnk` now uses the custom icon (`frontend\public\pft-icon.ico`, index 0); Explorer icon cache refreshed via `SHChangeNotify`.
- `frontend/index.html`: favicon link + `theme-color` meta pointing at `/pft-icon.ico`, so the browser tab shows the same icon. `vite build` copies it to `dist/pft-icon.ico`.

### Verification
- Generator output: `pft-icon.ico` 61,600 bytes, decoded ICO 32x32; preview visually checked at 256px and 64..16px on light/dark backgrounds.
- `cmd /c npm run build` → passed (27 modules), `dist/index.html` includes the favicon link.
- Live: `start-pft.bat -NoBrowser` + app tab in Chromium → favicon link `/pft-icon.ico` fetched with `200 image/x-icon` (61,600 bytes, valid ICO signature); closing the tab still auto-stopped both services (watchdog PID file removed).

## 2026-12-25 — One-click Windows launcher + auto-stop on tab/browser close

User-experience automation on top of v1; domain scope and API domain behavior unchanged.

### Added
- `start-pft.bat` / `stop-pft.bat` + `scripts/start-pft.ps1`, `scripts/stop-pft.ps1`, `scripts/pft-processes.ps1`: one-click start (hidden backend + frontend, readiness wait, browser open, idempotent when already running) and clean stop (only PFT processes; other programs on ports 8000/5173 are left untouched).
- Desktop shortcut `PFT.lnk` created on the supervisor's desktop pointing to `start-pft.bat` (minimized).
- **Auto-stop when the app tab/browser closes:**
  - Backend: `GET /api/session/stream` (SSE presence stream, one connection per open app tab, tracked in memory via `app/services/session_tracker.py`; Starlette cancel-on-disconnect removes the tab) and `GET /api/session/status` (`{ "active_clients": n }`).
  - Frontend: `App.tsx` opens the presence `EventSource` on mount and closes it on unmount/tab close.
  - Launcher: hidden watchdog `scripts/watch-pft.ps1` (PID in `logs\watchdog.pid`) polls `/api/session/status` every second; once at least one tab has connected, it stops backend + frontend after 6 seconds with zero active tabs. Refresh and multiple tabs are handled (only the last tab closing triggers stop). Manual dev mode (no launcher) has no watchdog.
- Backend tests `backend/tests/test_session.py` (tracker counts, status endpoint, unknown query param rejection).

### Fixed during this change
- Watcher lookup no longer scans process command lines (an earlier iteration could match unrelated PowerShell commands mentioning the script name); the watchdog PID is stored in `logs\watchdog.pid` and verified by command line before stopping.

### Verification
- Backend: `.\.venv\Scripts\python.exe -m pytest -q` → **50 passed** (1 harmless `httpx`/`TestClient` warning).
- Frontend: `cmd /c npm test` → **23 passed**; `cmd /c npm run build` → passed (27 modules).
- Live browser E2E (Chromium, fresh backend + Vite through `start-pft.bat -NoBrowser`):
  - no tab open → `/api/session/status` `{"active_clients":0}`, services stay up;
  - app tab opened → `1`, still `1` after 9s (no premature stop);
  - page reload → back to `1`, still running 9s later;
  - two tabs → `2`; close one → `1`, still running 9s later;
  - close the last tab → backend and frontend stopped automatically (~6s grace), watchdog PID file removed and watchdog exited;
  - `stop-pft.bat` while running → services stopped, watchdog terminated, PID file removed, idle run reports "not running".

## 2026-12-25 — Post-review hardening

Fixes for issues found during an independent source review after the v1 QA PASS report. Scope and acceptance criteria are unchanged.

### Fixed
- **Day-boundary staleness (medium):** added `frontend/src/hooks/useLocalToday.ts`, which tracks the current local date and re-syncs at local midnight, on window focus, and on visibility change. `TransactionForm` now keeps its untouched default date current without saving; `ReportPanel` recalculates `Today` / `This Week` / `This Month` and untouched custom defaults automatically, and re-clicking the active preset forces a fresh report fetch.
- **CORS on unexpected 500s (medium):** added `SafeUnhandledErrorMiddleware` in `backend/app/main.py` inside the CORS layer. Unexpected non-storage exceptions now return the safe `500 INTERNAL_ERROR` envelope with CORS headers (details logged locally only).
- **Production preview CORS (medium):** backend CORS allowlist now includes `http://localhost:4173` and `http://127.0.0.1:4173`; `frontend/vite.config.ts` pins preview to `127.0.0.1:4173`.
- **Report date error messages (low):** backend validation errors now carry an optional `reason` (`missing`, `invalid_date`, `inverted_range`); frontend `ApiError` and `describeError` use it to show the precise bilingual message instead of always showing the inverted-range copy.
- **Partial load failure (low):** `App.tsx` now uses `Promise.allSettled` with separate `transactionsError` and `balanceError` states, so one failing endpoint no longer hides fresh data from the other.
- **Money display precision (low):** `formatMinor` no longer computes `minor / 100`; it splits integer minor units with BigInt division and localizes major/fraction digits via `Intl.NumberFormat` parts.
- **Form error clearing (low):** `TransactionForm` clears stale validation/API errors as soon as the user edits an input.
- **Date validation consistency (low):** `isValidIsoDate` now accepts years `0001`–`0099` like the backend (and rejects year `0000`); `toIsoDate` pads the year to 4 digits.
- **Date preset math across year/month boundaries:** date helpers construct local dates with `setFullYear`, avoiding legacy `0..99 => 1900..1999` behavior.

### Added
- Frontend test suite using Vitest (`npm test`, `vitest` devDependency):
  - `frontend/src/utils/money.test.ts` — amount parsing (decimal, limits, Persian/Arabic-Indic digits) and locale formatting (en/fa, negative, large integers).
  - `frontend/src/utils/dates.test.ts` — local ISO formatting, presets across week/month/year/leap boundaries, midnight delay, ISO date validity.
  - `frontend/src/i18n/errors.test.ts` — error-code/field/reason mapping in both languages.
- Backend regression tests:
  - `test_unexpected_exception_returns_safe_500_with_cors`
  - `test_preview_origins_are_allowed`
  - `test_unallowed_origin_gets_no_cors_header`
  - Report-date tests now assert `reason` (`missing`, `invalid_date`, `inverted_range`).

### Documentation
- `docs/qa-report.md`: added post-review hardening addendum; corrected acceptance-criteria count to **42** `AC-*` (plus 15 `EC-*` and 6 NFRs) — previously mislabeled as "48 acceptance criteria".
- `docs/architecture.md`: documented error `reason`, CORS origins, safe 500 middleware, `useLocalToday`, integer money formatting, frontend tests.
- `README.md`: added frontend test command, preview instructions, error envelope `reason`, changelog link, updated status.

### Verification
- Backend: `.\.venv\Scripts\python.exe -m pytest -q` → **46 passed** (1 harmless `httpx`/`TestClient` deprecation warning).
- Frontend: `cmd /c npm test` → **23 passed** (3 files).
- Frontend: `cmd /c npm run build` (`tsc --noEmit && vite build`) → passed.

## 2026-12-25 — v1 implementation and QA pass

- Built local-only PFT v1: React + Vite + TypeScript frontend, FastAPI + SQLite backend.
- Implemented transactions create/list/delete, derived balance, expense reports (Today / This Week / This Month / Custom, inclusive), fa/en bilingual UI with RTL, structured error envelope, and local SQLite persistence.
- QA report: PASS with 43 backend tests passing (now 46 after hardening).

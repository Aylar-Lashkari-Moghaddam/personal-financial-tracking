# PFT v1 Architecture

## 1. Status
- **Status:** Approved by supervisor (2026-12-25) — implemented in Build phase
- **Depends on:** `docs/spec.md` (approved v1 spec)
- **Implementation:** `backend/` (FastAPI + SQLite) and `frontend/` (React + Vite + TypeScript); QA results in `docs/qa-report.md`

## 2. Architecture Diagram (Archify)
Interactive diagram: [PFT v1 Local Desktop Architecture](../.archify/architecture-pft-v1-20261225-180244/pft-v1-architecture.html)

```text
[Single User]
     │ uses (fa/en)
     ▼
┌──────────────────────── Local desktop machine — no external server ────────────────────────┐
│ [Frontend UI] ──HTTP/JSON · localhost──▶ [Backend API] ──validate & compute──▶ [Validation] │
│  React+Vite+TS                              FastAPI :8000                      & Reports    │
│  i18n fa/en + RTL                                                                │ SQL R/W   │
│                                                                                  ▼           │
│                                                                         [Local SQLite]      │
└────────────────────────────────────────────────────────────────────────────────────────────┘
```

- Diagram artifact (tracked): `.archify/architecture-pft-v1-20261225-180244/pft-v1-architecture.html`
- Generator metadata (`candidate.json` and other `.json` files) is local-only and gitignored because it contains local absolute paths.

## 3. Approved Stack
- **Frontend:** React + Vite + TypeScript — UI, state, i18n (fa/en), RTL layout, API client.
- **Backend:** Python + FastAPI — local HTTP API bound to `127.0.0.1`, validation, business rules, error contract.
- **Database:** SQLite (local file DB) — single-user persistence, accessed only by backend.
- **Icons/visuals:** none in v1 (not in scope).

## 4. Constraints
- Desktop-first, local-only, no external server or cloud dependency.
- Future target: Android/mobile — API contract and backend rules stay reusable.
- Frontend and backend fully separated: separate folders, dependencies, run commands, API boundary.
- Single user, single currency (static/generic currency label in UI copy only).
- Bilingual `fa`/`en`; Persian => RTL (`dir="rtl"`), English => LTR.

## 5. Components & Responsibilities
| Component | Type | Responsibility | Not responsible for |
|---|---|---|---|
| Frontend UI | `frontend/` | Forms, transaction list, balance view, expense report filters, delete confirmation, language switch, RTL, error message rendering | Authoritative validation, totals, persistence |
| Backend API | `backend/` | HTTP endpoints, request parsing, JSON responses, status codes, error envelope, CORS for local dev/preview origins | Rendering, locale layout |
| Validation & Reports (services) | `backend/app/services` | Input validation, `amount_minor` rules, date/range checks, balance/report aggregation | Direct DB access outside repository |
| Local SQLite | `backend/app/db` | Persistent `transactions` table in local DB file | Business rules |
| Single User | external actor | Uses the app in fa/en | — |

## 6. Folder Structure (implemented)
```text
Personal Financial Tracking project/
  AGENT.md
  opencode.json          # OpenCode instructions + permission rules (read/edit/shell/skill/webfetch/websearch)
  docs/
    spec.md
    architecture.md
    qa-report.md
    requirements-checklist.md  # supervisor requirement -> evidence matrix
  CHANGELOG.md
  .opencode/
    agents/              # pft-analyst, pft-builder, pft-qa (scoped permissions)
    skills/              # custom: pft-windows-launcher, pft-release-check; vendored: archify, archify-pr
  .archify/
    architecture-pft-v1-20261225-180244/
      pft-v1-architecture.html  # interactive diagram (generator JSON metadata is local-only/gitignored)
  backend/
    app/
      main.py        # FastAPI app + local CORS + safe 500 middleware + error handlers
      errors.py      # structured ApiError envelope (field/reason)
      api/           # routers: transactions, balance, reports, session + query allowlist
      schemas/       # Pydantic request/response schemas
      services/      # validation, balance, expense report logic, session presence tracker
      db/            # connection helper, SQLite file path, schema init
    tests/           # pytest tests (transactions, balance, reports, errors, session)
    pytest.ini
    requirements.txt
    requirements-dev.txt
  frontend/
    src/
      api/           # typed API client + presence stream helper
      components/    # TransactionForm, TransactionList, BalanceCards, ReportPanel
      hooks/         # useLocalToday (midnight/focus/visibility date sync)
      i18n/          # fa/en message catalog, context, error mapping (+ tests)
      utils/         # money parsing/formatting, date ranges/validation (+ tests)
      App.tsx        # dashboard composition + per-tab presence stream
    package.json
    vite.config.ts   # dev :5173, preview :4173 (both CORS-allowlisted)
    tsconfig.json
    index.html      # page shell + favicon link (/pft-icon.ico)
    public/pft-icon.ico  # multi-size app icon (shortcut + browser tab)
  scripts/
    start-pft.ps1        # starts backend/frontend hidden, waits for readiness, launches watchdog + browser
    watch-pft.ps1        # hidden watchdog: stops services after 6s with no open app tab
    stop-pft.ps1         # manual stop (kills watchdog + services)
    pft-processes.ps1    # shared process lookup / stop helpers
    build-pft-icon.ps1   # generates frontend/public/pft-icon.ico (pure PowerShell + System.Drawing)
  start-pft.bat          # double-click launcher (runs start-pft.ps1)
  stop-pft.bat           # double-click stop (runs stop-pft.ps1)
  logs/                  # launcher logs + watchdog.pid (gitignored)
  README.md
```

## 7. Data Model (SQLite table `transactions`)
| Column | Type | Rules |
|---|---|---|
| `id` | TEXT (UUID) | PK, generated by backend |
| `type` | TEXT | `income` or `expense` only (CHECK constraint) |
| `amount_minor` | INTEGER | `> 0` and `<= 999,999,999` (CHECK constraint) |
| `date` | TEXT (ISO `YYYY-MM-DD`) | Valid calendar date; no time component |
| `note` | TEXT NULL | Trimmed; max 200 chars; empty => NULL |
| `category` | TEXT NULL | Trimmed; max 50 chars; empty => NULL |
| `created_at` | TEXT (ISO 8601 UTC) | Set by backend on create |
| `updated_at` | TEXT (ISO 8601 UTC) | Set by backend on create |

- Derived values (never stored): `total_income_minor`, `total_expense_minor`, `balance_minor`, `total_expense_minor` per report.
- Money math uses integer minor units only; frontend accepts decimal input (max 2 decimals) and converts to/from minor units for display.

## 8. Local API Contract (localhost only)
Base URL (dev): `http://127.0.0.1:8000/api`

### 8.1 Endpoints
| Method | Path | Request | Success response |
|---|---|---|---|
| `POST` | `/api/transactions` | JSON: `type`, `amount_minor`, `date`, optional `note`, `category` | `201` created transaction object |
| `GET` | `/api/transactions` | — | `200` array of transaction objects, ordered `date DESC, created_at DESC` |
| `DELETE` | `/api/transactions/{id}` | path id | `204` no content (or `200 {id}`); `404` if missing |
| `GET` | `/api/balance` | — | `200` `{ total_income_minor, total_expense_minor, balance_minor }` |
| `GET` | `/api/reports/expenses` | query `from`, `to` (`YYYY-MM-DD`) | `200` `{ from, to, items: [expense...], total_expense_minor }` |
| `GET` | `/api/health` | — | `200` `{ "status": "ok" }` |
| `GET` | `/api/session/status` | — | `200` `{ "active_clients": n }` (open app tabs, for the launcher watchdog) |
| `GET` | `/api/session/stream` | — (kept open) | `200 text/event-stream` presence stream, one SSE connection per open UI tab; ends when the tab closes |

- All endpoints reject unknown query parameters (`422 VALIDATION_ERROR`, `field` = parameter name).

### 8.2 Transaction object
```json
{
  "id": "uuid-string",
  "type": "expense",
  "amount_minor": 1250,
  "date": "2026-12-25",
  "note": "Lunch",
  "category": "Food",
  "created_at": "2026-12-25T18:00:00Z",
  "updated_at": "2026-12-25T18:00:00Z"
}
```
- `note` / `category` are `null` when omitted/blank.
- Wire amounts are always integers (`amount_minor`), never floats.

### 8.3 Error envelope (structured, stable codes)
```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "amount_minor must be greater than 0",
    "field": "amount_minor",
    "reason": "out_of_range"
  }
}
```
- `field` is optional; `reason` is an optional refinement for validation errors (report dates use `missing`, `invalid_date`, `inverted_range`).
- `400`/`422` validation error (`VALIDATION_ERROR`), `404` not found (`NOT_FOUND`), `405` method not allowed (`METHOD_NOT_ALLOWED`), `500` storage/unexpected (`INTERNAL_ERROR`, safe generic message; details logged locally only).
- Unexpected exceptions are caught by `SafeUnhandledErrorMiddleware` inside the CORS layer, so even unexpected `500` responses carry CORS headers and a safe envelope.
- Unknown routes also return the structured envelope with `404 NOT_FOUND`.
- Frontend maps `error.code` + `field` + `reason` to localized `fa`/`en` messages from the i18n catalog (backend stays locale-agnostic).
- Unknown/extra JSON fields are rejected (`422`).

### 8.4 Domain rules enforced by backend
- `type` ∈ {`income`, `expense`}.
- `amount_minor`: integer, `1 <= amount_minor <= 999,999,999`.
- `date`: valid ISO `YYYY-MM-DD`; nullable note/category trimmed with max lengths.
- Reports: only `type=expense`; inclusive range `[from, to]`; `from <= to`; invalid range => structured validation error.
- Presets computed in frontend using local calendar date: `Today` = today; `This Week` = today-6..today; `This Month` = first..last day of current month; `Custom` = user-picked inclusive range. `useLocalToday` keeps presets and untouched defaults current across local midnight and after focus/visibility changes.
- Delete non-existent id => `404 NOT_FOUND`; UI shows localized message, no crash.

## 9. Frontend Architecture
- React + Vite + TypeScript SPA served locally; calls backend via `VITE_API_BASE_URL` (default `http://127.0.0.1:8000`).
- Pages/components: transaction form, transaction list (with delete + confirmation), balance summary cards, expense report with preset selector (`Today`/`This Week`/`This Month`/`Custom` date inputs), language switch.
- i18n: `src/i18n/` holds `fa` and `en` catalogs for all user-visible strings and error-code messages; selected language persisted in `localStorage`; `<html dir>` toggles `rtl`/`ltr`.
- State loading/empty/error states for every data view; no silent failures. Initial list/balance loading uses `Promise.allSettled` with separate error states so one failing endpoint does not hide fresh data from the other.
- Day boundary: `useLocalToday` re-syncs the local date at midnight and on window focus/visibility; form untouched date and report presets/custom defaults follow it.
- Money display: `formatMinor` splits integer minor units with BigInt division and localizes digits/separators via `Intl.NumberFormat` parts (no floating-point division).
- Frontend never computes authoritative totals; it displays values returned by backend.
- Presence/auto-stop: `App.tsx` opens one `EventSource` to `/api/session/stream` per open tab (auto-reconnecting, closed on unmount/tab close). The backend tracks live streams in memory; the launcher watchdog polls `/api/session/status` and stops backend + frontend about 6 seconds after the last tab disconnects. Manual dev mode has no watchdog, so nothing shuts down unexpectedly outside the launcher.
- Unit tests: Vitest (`npm test`) covers money parsing/formatting, date presets/validation/midnight delay, and error-message mapping.

### Agent control plane
- `opencode.json`: loads `AGENT.md`, `docs/spec.md`, and `docs/architecture.md`; defines ordered `permissions` (`allow`/`deny`/`ask`, last match wins) for `read`, `edit`, `shell`, `skill`, `webfetch`, and `websearch`.
  - Denies reading/editing `backend/data` (the real financial DB and WAL/SHM files) and `.env*`; denies editing `logs/`, `.git/`, `backend/.venv/`, `frontend/node_modules/`, and `frontend/dist/`.
  - Denies destructive shell actions (force push, hard reset, `git clean`, recursive delete, disk format, shutdown) and asks before web access.
- `.opencode/agents/*.md`: scoped frontmatter permissions appended after global rules:
  - `pft-analyst`: edits only `docs/*` and `AGENT.md`; shell denied.
  - `pft-builder`: inherits project read/edit restrictions; `git *` shell denied, `rm`/`Remove-Item`/`del` ask, recursive deletes denied.
  - `pft-qa`: read-only (all edits denied), `webfetch` denied, shell asks except denied `git`/delete/data/env commands.
- `.opencode/skills/`: project skills `pft-windows-launcher` and `pft-release-check` (with `SKILL.md`), plus vendored `archify`/`archify-pr`.
- Guardrail note: shell permissions filter/ask/deny commands by scanned text; shell still runs with host user authority, so permissions are guardrails rather than an OS sandbox.

## 10. Runtime & Local Setup (target commands)
- One-click (Windows): `start-pft.bat` starts backend + frontend hidden, waits for `/api/health` and the Vite URL, starts the hidden watchdog (`scripts/watch-pft.ps1`) and opens the browser; `stop-pft.bat` stops watchdog + both services. Watchdog PID is kept in `logs\watchdog.pid`; it only ever targets PFT processes (uvicorn on 8000, Vite on 5173).
- Backend (from `backend/`): create venv, `pip install -r requirements.txt`, run `uvicorn app.main:app --host 127.0.0.1 --port 8000`.
- Frontend (from `frontend/`): `npm install`, run `npm run dev` (Vite fixed to `127.0.0.1:5173`); production preview via `npm run build` + `npm run preview` on `127.0.0.1:4173`.
- Backend enables CORS only for the local frontend origins: `http://localhost/127.0.0.1` on ports `5173` (dev) and `4173` (preview).
- SQLite DB file stored locally (e.g., `backend/data/pft.sqlite3`, gitignored) and created/migrated on backend start.
- Frontend tests (from `frontend/`): `npm test` (Vitest).
- Backend tests (from `backend/`): `pytest`.

## 11. Security & Error Handling
- API binds to `127.0.0.1` only (no external exposure). No auth in v1 (single local user, out of scope).
- No secrets required.
- Backend: structured validation errors, 404 for missing ids, safe 500 on any unexpected/DB/storage failure (caught inside the CORS layer so headers are preserved); no stack traces or internal details to UI.
- Frontend: shows localized error/empty/loading states; invalid input does not crash UI; duplicate submits guarded (disable while saving); validation errors clear while editing.
- Local-only logging for backend technical errors.
- Agent guardrails: `opencode.json` plus `.opencode/agents/*.md` permissions keep agents out of the real SQLite DB, `.env*`, logs, `.git`, and dependency/build folders, and block destructive shell operations; QA agent is read-only.

## 12. Android Future Notes
- Keep business rules and validation in backend services so a future mobile client can reuse the same domain contract.
- Local storage/API boundary is prepared for later replacement/port (e.g., embedded backend or API adaptation) without changing UI logic expectations.
- Do not build mobile-native code in v1.

## 13. Architecture Acceptance Checks
- [x] `frontend/` and `backend/` exist and run independently with separate dependencies.
- [x] All API endpoints in Section 8 implemented and bound to localhost.
- [x] Backend validates all inputs and returns the structured error envelope.
- [x] SQLite persists transactions across restarts.
- [x] Frontend calls backend only (no direct DB access).
- [x] Bilingual fa/en + RTL works per `docs/spec.md`.
- [x] OpenCode config (`opencode.json`) and `.opencode/` agents/skills define scoped permissions, project agents, and project skills; verified in `docs/requirements-checklist.md`.

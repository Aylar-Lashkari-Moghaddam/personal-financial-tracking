# Personal Financial Tracking (PFT)

Local desktop-first personal finance app (future Android target), built with supervised AI agents.

## v1 Scope (implemented)
- Record income/expense transactions; list them newest first; delete with confirmation.
- Show total income, total expense, and derived balance.
- Expense report by time range: Today, This Week (rolling 7 days), This Month, Custom (inclusive).
- Bilingual UI (Persian `fa` / English `en`) with RTL for Persian and LTR for English.
- Local-only storage in SQLite; no external server, accounts, or cloud dependencies.
- Single currency label in UI copy; money is stored/sent as integer minor units (`amount_minor`).

## Project structure
- `frontend/` - React + Vite + TypeScript UI (`src/api`, `src/components`, `src/i18n`, `src/utils`).
- `backend/` - FastAPI local API + SQLite (`app/api`, `app/schemas`, `app/services`, `app/db`, `tests`).
- `docs/` - [spec](docs/spec.md), [architecture](docs/architecture.md), [QA report](docs/qa-report.md), [requirements checklist](docs/requirements-checklist.md).
- `scripts/` - one-click Windows start/stop/watch automation (`start-pft.ps1`, `watch-pft.ps1`, `stop-pft.ps1`, `pft-processes.ps1`) and the app icon generator (`build-pft-icon.ps1`).
- `.opencode/agents/` - project-specific agents (`pft-analyst`, `pft-builder`, `pft-qa`) with scoped permissions.
- `.opencode/skills/` - project-specific skills (`pft-windows-launcher`, `pft-release-check`) plus vendored diagram skills (`archify`, `archify-pr`).
- `opencode.json` - OpenCode instructions and permission guardrails (read/edit/shell/skill/webfetch/websearch).
- `AGENT.md` - project rules for agents.
- `CHANGELOG.md` - dated record of project changes and fixes.
- `.archify/` - generated interactive architecture diagram HTML (generator JSON metadata is local-only and gitignored).

## Prerequisites
- Python 3.11+ (verified with Python 3.14) with `venv`/`pip`.
- Node.js 20+ (verified with Node 26) and npm.

## Quick start (Windows)

1. Double-click **`start-pft.bat`** in the project folder, or the **PFT** shortcut on the desktop (custom app icon).
   - It starts the backend and frontend in the background, waits until both are ready, and opens the app in your default browser at `http://127.0.0.1:5173`.
   - If the app is already running, it simply opens it again.
2. **Auto-stop:** close the last PFT browser tab (or exit the browser) and the launcher stops both the backend and frontend automatically a few seconds later — no need to run the stop script. With several PFT tabs open, closing one keeps the app running until the last one closes. Refreshing the page does not stop it.
   - You can still double-click **`stop-pft.bat`** to stop immediately. Your data stays in `backend\data\pft.sqlite3`.
3. Technical logs are written to `logs\` (`backend*.log`, `frontend*.log`) and are only needed for troubleshooting.
4. **Desktop shortcut & icon:** a **PFT** shortcut pointing to `start-pft.bat` is already on the desktop with a custom indigo chart-and-coin icon (`frontend\public\pft-icon.ico`, same icon as the browser tab). To recreate or regenerate it: run `powershell -ExecutionPolicy Bypass -File scripts\build-pft-icon.ps1` (writes the `.ico` plus a preview sheet in `logs\pft-icon-preview.png`), then make a shortcut to `start-pft.bat` and set its icon to `frontend\public\pft-icon.ico`.

Notes:
- The one-time setup below is required (the `.venv` and `node_modules` must exist). If they are missing, the launcher prints the exact setup commands.
- From a terminal you can also run `start-pft.bat` (add `-NoBrowser` to skip opening the browser) and `stop-pft.bat`.
- Auto-stop uses an in-memory presence stream (`GET /api/session/stream`); the background watchdog (`scripts/watch-pft.ps1`, PID in `logs\watchdog.pid`) checks `/api/session/status` once per second and stops the services after 6 seconds with no open app tab. Manual development mode (`uvicorn` + `npm run dev` without the launcher) has no watchdog and keeps running until you press Ctrl+C.
- If a browser discards a long-idle background tab, it counts as closed and the app stops; click the desktop shortcut again to restart it.
- The stop script only stops processes it recognizes as PFT (uvicorn on port 8000, Vite on port 5173); other programs on those ports are left untouched.

## Run locally (manual / development)

### 1) Backend API (terminal 1)
Run from `backend/` (Windows PowerShell shown):

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

- For bash/macOS/Linux, use `.venv/bin/python` instead of `.venv\Scripts\python.exe`.
- The API listens on `http://127.0.0.1:8000` only. Interactive API docs: `http://127.0.0.1:8000/docs`.
- SQLite file defaults to `backend/data/pft.sqlite3` (created on startup, gitignored).
- Override DB location with env var `PFT_DB_PATH` (optional; useful for tests/dev).

### 2) Frontend UI (terminal 2)
Run from `frontend/`:

```powershell
npm install
npm run dev
```

- Open `http://127.0.0.1:5173` (Vite is fixed to host `127.0.0.1`, port `5173`).
- Optional: set `VITE_API_BASE_URL` to change the API base (default `http://127.0.0.1:8000`).
- On Windows PowerShell, if `npm.ps1` is blocked by execution policy, use `cmd /c npm install` and `cmd /c npm run dev`.
- Production preview: `cmd /c npm run build` then `cmd /c npm run preview` serves the built UI at `http://127.0.0.1:4173` (allowlisted in backend CORS alongside the dev origins).

## Test & build
Backend (from `backend/`):

```powershell
.\.venv\Scripts\python.exe -m pytest -q
```

Frontend (from `frontend/`):

```powershell
cmd /c npm test
cmd /c npm run build
```

- `npm test` runs the Vitest unit suite (`src/utils/money.test.ts`, `src/utils/dates.test.ts`, `src/i18n/errors.test.ts`).
- `npm run build` runs `tsc --noEmit && vite build`.

## Local API overview
Base URL: `http://127.0.0.1:8000`

| Method | Path | Description |
|---|---|---|
| `GET` | `/api/health` | Health check (`{ "status": "ok" }`) |
| `POST` | `/api/transactions` | Create transaction (`201`) |
| `GET` | `/api/transactions` | List transactions (`date DESC, created_at DESC`) |
| `DELETE` | `/api/transactions/{id}` | Delete transaction (`204`; `404` if missing) |
| `GET` | `/api/balance` | `{ total_income_minor, total_expense_minor, balance_minor }` |
| `GET` | `/api/reports/expenses?from=YYYY-MM-DD&to=YYYY-MM-DD` | Inclusive expense report `{ from, to, items, total_expense_minor }` |
| `GET` | `/api/session/status` | Presence status for the launcher watchdog: `{ "active_clients": n }` |
| `GET` | `/api/session/stream` | Server-Sent Events presence stream (one connection per open app tab; used for auto-stop) |

- Errors use the structured envelope `{ "error": { "code", "message", "field"?, "reason"? } }`.
- `reason` refines report date validation errors (`missing`, `invalid_date`, `inverted_range`) so the UI shows the exact bilingual message.
- Unknown JSON body fields and unknown query parameters are rejected with validation errors (`422`).
- CORS allows only local frontend origins: `http://localhost:5173`, `http://127.0.0.1:5173`, `http://localhost:4173`, `http://127.0.0.1:4173`.

## Agent workflow (supervisor-controlled)
1. Analysis (`pft-analyst`) -> `docs/spec.md` (approved 2026-12-25).
2. Plan -> `docs/architecture.md` + Archify diagram (approved 2026-12-25).
3. Build (`pft-builder`) in small phases -> frontend + backend implementation.
4. Review/Test (`pft-qa`) -> `docs/qa-report.md` + `docs/requirements-checklist.md`.
5. Improve (`pft-builder`) as needed; verify with the `pft-release-check` skill before pushing.

### Agent permissions & skills
- `opencode.json` loads `AGENT.md`, `docs/spec.md`, and `docs/architecture.md`, and defines ordered `permissions` (`allow`/`deny`/`ask`; last match wins):
  - denies agent reads/edits of the real database (`backend/data/`), `.env*`, and writes to `logs/`, `.git/`, `.venv/`, `node_modules/`, and `dist/`;
  - denies destructive shell actions (force push, hard reset/clean, recursive delete, disk format, shutdown) and asks before web access.
- Agent frontmatter adds stricter scopes: `pft-analyst` edits only `docs/*` and `AGENT.md` (no shell); `pft-builder` cannot run `git` and needs approval for `rm`/`Remove-Item`/`del`; `pft-qa` is read-only and asks before shell commands.
- Project skills: `pft-windows-launcher` (launcher, desktop shortcut, SSE presence, auto-stop troubleshooting) and `pft-release-check` (test/build/privacy/remote checks before pushing). `archify` and `archify-pr` are vendored for architecture diagrams.

## Key documents
- Approved spec: [`docs/spec.md`](docs/spec.md)
- Approved architecture: [`docs/architecture.md`](docs/architecture.md)
- Architecture diagram (Archify): [`.archify/architecture-pft-v1-20261225-180244/pft-v1-architecture.html`](.archify/architecture-pft-v1-20261225-180244/pft-v1-architecture.html)
- QA report: [`docs/qa-report.md`](docs/qa-report.md)
- Requirements checklist: [`docs/requirements-checklist.md`](docs/requirements-checklist.md)
- Changelog: [`CHANGELOG.md`](CHANGELOG.md)

## Approved decisions (2026-12-25)
- Stack: React + Vite + TypeScript (frontend), FastAPI + SQLite (backend), local-only.
- Delete transaction is in v1 (with confirmation); edit is out of scope.
- Dates: `YYYY-MM-DD`; ranges inclusive; This Week = rolling last 7 days including today.
- Amounts: integer minor units (`amount_minor`, 1..999,999,999); single currency label in UI copy.

## Status
- Analysis and Plan: approved.
- Build: v1 implemented (backend + frontend, local verification completed).
- QA: PASS (2026-12-25) — 42 acceptance criteria (`AC-*`), 15 edge cases (`EC-*`), and 6 NFRs pass; see [`docs/qa-report.md`](docs/qa-report.md).
- Post-review hardening (2026-12-25): 46 backend tests pass, 23 frontend Vitest tests pass, frontend build passes; details in [`CHANGELOG.md`](CHANGELOG.md).
- One-click launcher + auto-stop (2026-12-25): Windows `start-pft.bat` / `stop-pft.bat` + desktop shortcut; servers stop automatically ~6s after the last app tab closes. 50 backend tests + 23 frontend tests pass; details in [`CHANGELOG.md`](CHANGELOG.md).
- Requirements compliance check (2026-12-27): PASS — all supervisor product, structure, agent, skill, permission, workflow, and diagram requirements verified; see [`docs/requirements-checklist.md`](docs/requirements-checklist.md). 50 backend tests + 23 frontend tests pass, production build passes, and live API smoke checks pass on a temporary DB.

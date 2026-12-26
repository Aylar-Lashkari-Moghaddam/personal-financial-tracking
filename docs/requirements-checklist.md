# PFT v1 Requirements Checklist

- **Check date:** 2026-12-27
- **Repository:** [Aylar-Lashkari-Moghaddam/personal-financial-tracking](https://github.com/Aylar-Lashkari-Moghaddam/personal-financial-tracking) (public, `main`)
- **Verdict:** **PASS** — all supervisor requirements are present and verified.

## 1. Product goal and core features

| Requirement | Status | Evidence |
|---|---|---|
| Personal finance software for recording income/expenses and analyzing personal finances | PASS | Approved scope in `docs/spec.md`; implemented in `frontend/` + `backend/`; QA in `docs/qa-report.md`. |
| Record income, expenses, and transactions (ثبت درآمد و هزینه و تراکنش) | PASS | `POST /api/transactions`, `GET /api/transactions`, `DELETE /api/transactions/{id}` in `backend/app/api/transactions.py`; UI in `TransactionForm.tsx` + `TransactionList.tsx` (delete with confirmation); tests in `backend/tests/test_transactions.py`; live smoke created income + expense, listed them, and deleted one. |
| Show income/expense balance (نمایش مانده درآمد و هزینه) | PASS | `GET /api/balance` + `backend/app/services/transaction_service.py`; UI `BalanceCards.tsx` (total income, total expense, derived balance, negative-balance display); tests in `backend/tests/test_balance.py`; live smoke returned income 10050, expense 2500, balance 7550, then 10050 after expense deletion. |
| Expense reports by different time ranges (گزارش هزینه‌ها در بازه‌های زمانی مختلف) | PASS | `GET /api/reports/expenses?from=...&to=...` (inclusive, expenses only); UI `ReportPanel.tsx` with `Today`, `This Week` (rolling 7 days), `This Month`, `Custom`; `useLocalToday` keeps dates current; tests in `backend/tests/test_reports.py` and `frontend/src/utils/dates.test.ts`; live smoke Today report returned the single expense (total 2500) and zero-total empty state after deletion. |
| Bilingual UI (fa/en) and RTL for Persian, LTR for English | PASS | `frontend/src/i18n/` message catalogs + provider; `<html dir>` toggles and persisted language; QA criteria `AC-L01`..`AC-L06` pass in `docs/qa-report.md`; Vitest `errors.test.ts` passes. |
| Local persistence across restart | PASS | SQLite via `backend/app/db/database.py`; live smoke restarted the backend on the same temporary DB and confirmed the remaining income transaction and balance persisted; QA `AC-T10` / `EC-12`. |

## 2. Engineering, agent, and asset requirements

| Requirement | Status | Evidence |
|---|---|---|
| Project structure (داشتن ساختار پروژه) | PASS | Top-level `frontend/`, `backend/`, `docs/`, `scripts/`, `.opencode/`, `.archify/`, `opencode.json`, `AGENT.md`, `README.md`, `CHANGELOG.md`, launcher `.bat` files; documented in `README.md` and `docs/architecture.md` section 6. |
| Separate frontend and backend (جدا کردن فرانت و بک‌اند) | PASS | Separate folders, `package.json` vs `requirements.txt`, separate run commands and tests; frontend calls HTTP API via `frontend/src/api/client.ts` only; backend owns validation, calculations, SQLite and error envelope. Verified by code layout + builds. |
| Main project rules in `AGENT.md` (تعریف قوانین اصلی با AGENT.md) | PASS | `AGENT.md` defines mission, v1 scope/out-of-scope, architecture rules, data rules, quality/error rules, supervisor workflow, working agreements, and Definition of Done. |
| At least one project-specific Agent (تعریف حداقل یک Agent اختصاصی) | PASS | Three project agents in `.opencode/agents/`: `pft-analyst.md` (requirements/docs), `pft-builder.md` (implementation), `pft-qa.md` (read-only QA), each with YAML frontmatter (`description`, `mode: subagent`, scoped `permissions`) and project prompt. |
| At least one project-specific Skill using `SKILL.md` (ساخت حداقل یک Skill اختصاصی با SKILL.md) | PASS | Two custom project skills: `.opencode/skills/pft-windows-launcher/SKILL.md` (launcher/auto-stop/SSE troubleshooting) and `.opencode/skills/pft-release-check/SKILL.md` (test/build/privacy/remote verification). Both have valid YAML frontmatter (`name`, `description`). Third-party `archify` and `archify-pr` skills are also included with their `SKILL.md` files. |
| Permissions configured to control Agent access to tools/files (تنظیم Permissionها) | PASS | `opencode.json` loads key instruction docs and defines ordered `allow`/`deny`/`ask` rules for `read`, `edit`, `shell`, `skill`, `webfetch`, and `websearch` (denies real DB `backend/data`, `.env*`, edits to logs/`.git`/deps/build output, and destructive shell actions). Agent frontmatter adds stricter scopes: `pft-analyst` docs-only editing/no shell; `pft-builder` no git shell and asks for deletes; `pft-qa` read-only with shell ask. Rules follow OpenCode V2 permission semantics (`last match wins`; agent rules appended after global rules). |
| Core features work correctly (امکانات اصلی به‌درستی کار کنند) | PASS | Backend 50 tests pass; frontend 23 tests pass; `tsc --noEmit` + Vite build pass; live API smoke on a temporary DB passes 19 checks covering create/list/balance/report/delete/persistence/validation; prior live browser E2E passed for UI/launcher per `docs/qa-report.md`. |
| Invalid inputs and possible errors handled (ورودی‌های نامعتبر و خطاهای احتمالی) | PASS | Pydantic/backend validation + structured error envelope `{ error: { code, message, field?, reason? } }`; unknown fields/query params rejected; 404 for missing delete; safe 500 middleware; bilingual error mapping in frontend; `backend/tests/test_errors.py`, `test_transactions.py`, `test_reports.py`; live smoke rejected zero/negative/decimal amount, invalid type, invalid date, extra field, inverted range, and missing delete id with the expected status/code. |
| Structured and maintainable code (کدها ساختارمند و قابل نگهداری) | PASS | Backend split into `api/`, `schemas/`, `services/`, `db/`, `errors.py`; frontend split into `api/`, `components/`, `hooks/`, `i18n/`, `utils/`; tests per module; small typed modules; TypeScript strict build passes. |
| Architecture diagram using `archify` skill (رسم دیاگرام معماری با اسکیل archify) | PASS | Interactive Archify artifact `.archify/architecture-pft-v1-20261225-180244/pft-v1-architecture.html` (936,954 bytes, contains HTML/SVG) is tracked and linked from `docs/architecture.md` section 2 and `README.md`. Generator JSON metadata is local-only and gitignored to avoid publishing local paths. |
| Supervisor-managed agent collaboration workflow | PASS | See section 3 below; approvals are recorded in `docs/spec.md`, `docs/architecture.md`, `docs/qa-report.md`, and `CHANGELOG.md`; `opencode.json` loads the rules/spec/architecture for agents, and permissions limit what each agent can do. |

## 3. Development workflow support (Analysis -> Plan -> Build -> Review -> Test -> Improve)

| Phase | Artifacts / mechanism | How the supervisor controls it |
|---|---|---|
| 1. Analysis | `docs/spec.md` (approved 2026-12-25), `pft-analyst` agent | Scope/acceptance criteria require supervisor approval before Build; analyst agent has no shell and can edit only docs/`AGENT.md`. |
| 2. Plan | `docs/architecture.md` (approved), Archify interactive diagram, `AGENT.md` | Architecture and stack decisions are recorded and approved; diagram artifact linked from docs. |
| 3. Build | `pft-builder` agent; `frontend/` + `backend/` code and tests | Builder restricted from git commands, protected data/env paths, and recursive deletes; must not expand scope without approval. |
| 4. Review | `pft-qa` agent; `docs/qa-report.md`; `docs/requirements-checklist.md` | QA is read-only and checks PASS/FAIL against spec acceptance criteria; defects documented before fixes. |
| 5. Test | `pytest` (50), Vitest (23), production build, live API smoke (temp DB), prior live browser E2E | Commands documented in `README.md`; results recorded below, in `docs/qa-report.md`, and `CHANGELOG.md`. |
| 6. Improve | Fixes/hardening in `CHANGELOG.md` and QA addenda; `pft-release-check` skill | Changes verified and re-tested before commit/push; human pushes/publishes via GitHub Desktop or approved release flow. |

## 4. Verification runs (2026-12-27)

| Check | Command / method | Result |
|---|---|---|
| Backend tests | `backend\.venv\Scripts\python.exe -m pytest -q` (from `backend/`) | **50 passed**, 1 harmless Starlette/httpx deprecation warning (6.22s) |
| Frontend unit tests | `cmd /c npm test` (from `frontend/`) | **3 test files passed, 23 tests passed** |
| Frontend type-check + production build | `cmd /c npm run build` (from `frontend/`) | **Passed** — `tsc --noEmit` + Vite build, 27 modules transformed |
| Live API smoke (isolated temporary SQLite DB via `PFT_DB_PATH`, port 8011) | Create income 10050 + expense 2500 today; list; balance; Today expense report; invalid inputs; inverted range; missing delete; delete expense; balance/report refresh; restart backend | **19/19 checks passed**; user DB untouched; data persisted after backend restart |
| OpenCode config & agent/skill checks | JSON parse of `opencode.json`; rule/field inspection; agents and `SKILL.md` frontmatter check | Valid; 34 ordered permission rules; 3 project agents; 2 project skills (+ 2 vendored Archify skills) |
| Architecture diagram | File/HTML/SVG/title check for Archify artifact | Present (936,954 bytes) and linked from docs/README |
| Repository hygiene | Git tracked/remote checks | No SQLite DB, logs, venv, `node_modules`, `dist`, `.env`, or local paths/secrets tracked; verified remote tree after push |

## 5. Notes and boundaries

- The real financial database `backend/data/pft.sqlite3` is intentionally ignored by Git and was not read or modified by tests/smoke checks; tests and live smoke use temporary DB files.
- `opencode.json` shell rules are guardrails applied to scanned commands, not an operating-system sandbox; sensitive paths (`backend/data`, `.env*`) and destructive operations are explicitly denied.
- `docs/spec.md` v1 scope is unchanged: no auth, cloud sync, budgets, charts, export/import, recurring transactions, multi-account, edit, or mobile-native code.

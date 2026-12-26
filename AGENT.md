# AGENT.md - Personal Financial Tracking (PFT)

## Mission
Build a personal finance tracking application with supervised AI agents. The human supervisor reviews and approves each phase; agents do the implementation work.

## Scope (v1)
- Desktop-first local app (no external server). Future target: Android/mobile.
- Core features only:
  1. Record income/expense transactions.
  2. Show income/expense balance.
  3. Show expense reports by time range.
- Bilingual UI: Persian (fa) and English (en), with RTL support for Persian.
- Local storage only (SQLite/file-based local DB). Single user.

## Out of scope (v1)
- Authentication/multi-user.
- Cloud sync/server backend hosting.
- Budgets, charts, CSV/PDF export, recurring transactions, multi-account.
- Any feature not listed in Scope (v1).

## Project structure
- `frontend/` - UI application (user interaction, i18n, presentation).
- `backend/` - Local API/service layer (validation, business rules, persistence, reports).
- `docs/` - Spec, architecture, QA reports, decisions.
- `.opencode/agents/` - Project-specific agent definitions (`pft-analyst`, `pft-builder`, `pft-qa`) with scoped permissions.
- `.opencode/skills/` - Project-specific skills (`pft-windows-launcher`, `pft-release-check`) and vendored diagram skills (`archify`, `archify-pr`).
- `opencode.json` - OpenCode config: loads `AGENT.md` and key docs, defines allow/deny/ask permissions.
- `docs/requirements-checklist.md` - Requirement-to-evidence verification checklist.

## Architecture rules
- Keep frontend and backend separated (separate folders, dependencies, run commands).
- Backend owns: input validation, persistence (SQLite), balance/report calculations, error responses.
- Frontend owns: UI/state/i18n/RTL rendering and API calls; do not duplicate business rules beyond display.
- Use a clear local API contract between frontend and backend.

## Data rules
- Transaction fields (v1): `id`, `type` (`income`|`expense`), `amount_minor` (integer minor units; > 0, max 999,999,999), `date` (`YYYY-MM-DD`), `note` (optional), `category` (optional), `created_at`, `updated_at`.
- Money is stored, validated, and exchanged as integer minor units (`amount_minor`); no floating-point money math or decimals on the wire.
- Balance is derived (`total_income - total_expense`), not stored as a source of truth.
- Expense report filters by date range and `type=expense`; date boundaries must be handled correctly.

## Quality & error-handling rules
- Validate all inputs (required fields, type, amount > 0, valid date, valid date range where start <= end).
- Handle invalid input and runtime errors gracefully: clear bilingual user messages, no crashes, no silent failures.
- Keep code modular, readable, and maintainable; prefer small, testable changes.
- Add/update tests when behavior is added or changed (at least for backend validation/report logic).

## Agent workflow rules (supervisor-controlled)
1. **Analysis** - confirm requirements and acceptance criteria (`docs/spec.md`).
2. **Plan** - define structure/architecture/diagram (`docs/architecture.md`).
3. **Build** - implement in small phases; no out-of-scope features.
4. **Review** - QA checks against acceptance criteria (`docs/qa-report.md`).
5. **Test** - run and manually verify.
6. **Improve** - fix issues and re-test.

### Working agreements for agents
- Read `AGENT.md` and relevant `docs/*` before making changes.
- Respect `opencode.json` and agent frontmatter permissions; never bypass deny rules.
- Do not expand scope without supervisor approval.
- Do not make destructive changes (delete unrelated files/data) without explicit approval.
- After each phase report: changed files, how to run, how to test/verify, known risks/open questions.
- When updating architecture docs, include an architecture diagram (use `archify` skill when available).
- Keep UI text bilingual (fa/en) and Persian layout RTL-correct.

## Definition of Done (v1)
- The 3 core features work correctly.
- Invalid inputs/errors are handled safely.
- Frontend and backend are separated.
- Code is structured and maintainable.
- Project contains `AGENT.md`, project agent(s), project skill(s), permissions, and an architecture diagram.

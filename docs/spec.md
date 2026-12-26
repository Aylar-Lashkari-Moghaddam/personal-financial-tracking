# PFT v1 Specification

## 1. Status
- **Status:** **Approved by supervisor (2026-12-25)** — Analysis phase deliverable
- **Version:** v1
- **Last updated:** 2026-12-25
- **Rule:** No Build work starts until this spec is approved by the supervisor. (Approved.)

## 2. Goal
Deliver a local, desktop-first personal finance tracker (future Android target) that lets a single user record income and expense transactions, see their balance, and view expense reports by time range. The app is bilingual (Persian/English) with correct RTL support for Persian and stores data locally with no external server.

## 3. Scope (v1)

### In scope
- Create income/expense transactions.
- View transaction list (most recent first).
- Delete a transaction (for correction) — **approved for v1** (with explicit UI confirmation).
- Show totals: total income, total expense, balance (`income - expense`).
- Expense report filtered by time range: Today, This Week, This Month, Custom.
- Bilingual UI (fa/en) with language switch.
- RTL layout when Persian is active; LTR when English is active.
- Local persistence (SQLite/local file DB) across app restarts.
- Frontend and backend separated with a local API contract.

### Out of scope (v1)
- Authentication, multi-user, roles/permissions.
- Cloud sync, remote server, online hosting.
- Budgets, categories management UI beyond optional free-text category field.
- Charts/graphs.
- CSV/PDF export/import.
- Recurring transactions.
- Multi-account / multi-currency / currency conversion.
- Edit transaction (unless supervisor explicitly adds it).
- Attachments, receipts, tags, search beyond basic listing/report filter.
- Mobile-native build (future target only; v1 is desktop-first local).

## 4. User Stories (v1)

| ID | Story | Acceptance (summary) |
|---|---|---|
| US-1 | As a user, I can add an income transaction so I can track money received. | Valid income is saved and visible in list and totals. |
| US-2 | As a user, I can add an expense transaction so I can track money spent. | Valid expense is saved and visible in list and totals. |
| US-3 | As a user, I can see total income, total expense, and balance so I understand my financial status. | Totals reflect all saved transactions accurately. |
| US-4 | As a user, I can view an expense report for a selected time range so I can analyze spending. | Report shows only matching expenses and correct total. |
| US-5 | As a user, I can switch between Persian and English so I can use the app in my preferred language. | UI text and layout direction update correctly. |
| US-6 | As a user, I see clear error messages when input is invalid so I can fix it without the app breaking. | Bilingual validation/error message shown; no crash/silent fail. |
| US-7 | As a user, I can delete a mistaken transaction so my records stay correct. | Deletion (with confirmation) removes the transaction and updates list/totals/report. |

## 5. Functional Requirements

### 5.1 Transactions
- **FR-T1 (Create):** The system shall allow creating a transaction with required fields `type`, `amount`, `date` and optional fields `note`, `category`.
- **FR-T2 (Type):** `type` must be exactly `income` or `expense`.
- **FR-T3 (List):** The system shall display a transaction list showing at least: date, type, amount, category (if any), note (if any).
- **FR-T4 (Ordering):** Transaction list shall be ordered by `date` descending, then `created_at` descending (newest first).
- **FR-T5 (Persistence):** Created transactions shall be stored in local DB and remain available after app restart.
- **FR-T6 (Delete - approved):** The system shall allow deleting a transaction by id. Deletion requires explicit user confirmation in UI. After deletion, list and totals update immediately; deleting a missing id returns a clear not-found error.
- **FR-T7 (No edit in v1):** Editing transactions is not supported in v1 unless supervisor approves scope change.

### 5.2 Balance
- **FR-B1:** The system shall display `total_income`, `total_expense`, and `balance`.
- **FR-B2:** `total_income` = sum of `amount` for all transactions where `type=income`.
- **FR-B3:** `total_expense` = sum of `amount` for all transactions where `type=expense`.
- **FR-B4:** `balance` = `total_income - total_expense` (may be negative).
- **FR-B5:** Balance values are derived from stored transactions at query time; balance is not stored as a source of truth.
- **FR-B6:** Totals/balance update after any successful create/delete.

### 5.3 Expense Reports
- **FR-R1:** The system shall provide an expense report view/filter with presets: `Today`, `This Week`, `This Month`, `Custom`.
- **FR-R2:** Report includes only transactions where `type=expense`.
- **FR-R3:** Report displays the filtered expense list and `report_total_expense` for the selected range.
- **FR-R4 (Date range filter):** A transaction is included when its `date` is within the inclusive range `[from_date, to_date]`.
- **FR-R5 (Presets):**
  - `Today`: `from_date = to_date = current local date`.
  - `This Week`: last 7 calendar days including today (`from_date = today - 6 days`, `to_date = today`). *(Approved: simple rolling window.)*
  - `This Month`: current calendar month (`from_date = first day of current month`, `to_date = last day of current month`).
  - `Custom`: user selects `from_date` and `to_date`.
- **FR-R6:** Empty range result shows an empty state (not an error) with a zero total.
- **FR-R7:** Invalid custom range (`from_date > to_date`) is rejected with a clear bilingual message.

## 6. Data Model

### 6.1 Entity: `transactions`

| Field | Type | Required | Constraints / Notes |
|---|---|---|---|
| `id` | string (UUID) | yes | Unique, generated server-side/backend. Immutable. |
| `type` | enum string | yes | `income` or `expense` only. |
| `amount_minor` | integer (minor units) | yes | **Stored/sent as integer minor units** (e.g., `amount_minor: 1250` = 12.50). Must be `> 0` and `<= 999,999,999`. Represents value in a single user currency (no currency code in v1). UI accepts decimal input with max 2 decimals and formats for display. |
| `date` | string (ISO date) | yes | User-facing transaction date in `YYYY-MM-DD` format. No time component. |
| `note` | string | no | Optional, trimmed. Max length 200 chars (v1 limit). Empty string treated as null. |
| `category` | string | no | Optional free-text, trimmed. Max length 50 chars. Empty string treated as null. |
| `created_at` | string (ISO datetime UTC) | yes | Set by backend on create. |
| `updated_at` | string (ISO datetime UTC) | yes | Set by backend on create/update (update only relevant if future edit is added). |

### 6.2 Money Handling Rule
- UI may accept decimal input (e.g., `12.50`), but the backend must normalize/validate and store as integer minor units.
- All calculations (totals, balance, report totals) use integer arithmetic on minor units.
- API responses return the amount in a consistent format (minor units integer **and/or** a decimal string) — exact contract decided in Plan; must be unambiguous and documented.
- Negative or zero amounts are invalid. Maximum amount limit should be defined in implementation (e.g., <= 999,999,999 minor units) to prevent overflow/abuse; reject with validation error.

### 6.3 Derived Values (not stored)
- `total_income`, `total_expense`, `balance`, `report_total_expense`.

## 7. Validation & Error Handling

### 7.1 Input Validation Rules
- **V1:** `type` is required and must be `income` or `expense`.
- **V2:** `amount` is required, numeric, > 0, and within allowed range.
- **V3:** `amount` must not have more decimal precision than supported minor units (e.g., max 2 decimal places when minor unit = 1/100). Reject ambiguous/invalid formats.
- **V4:** `date` is required and must be a valid calendar date in `YYYY-MM-DD`.
- **V5:** `note` max 200 chars; `category` max 50 chars (after trim).
- **V6:** Unknown/extra fields are rejected with a validation error (approved default).
- **V7 (report):** `from_date` and `to_date` must be valid dates; `from_date <= to_date`.
- **V8 (delete):** `id` must exist; non-existent id returns a not-found error.

### 7.2 Error Handling Rules
- **E1:** Backend is the source of truth for validation. Frontend may do basic UX validation but must not replace backend validation.
- **E2:** Invalid input never crashes the app and never silently fails.
- **E3:** API errors return structured responses with: stable error `code`, human-readable `message`, and optional `field`/details.
- **E4:** Frontend displays clear bilingual user messages for validation errors, not-found, and runtime/storage failures.
- **E5:** Message language follows the currently selected UI language (fa or en).
- **E6:** System/storage errors (DB unavailable, write failure) show a generic safe bilingual message and log technical detail locally for dev/debug (no sensitive cloud logging).
- **E7:** Loading/empty/error states are visible and distinguishable (not blank screens).

### 7.3 Bilingual Error Message Expectations (minimum)
The system must provide localized messages (fa/en) for at least:
- Required field missing.
- Invalid transaction type.
- Amount must be greater than zero.
- Invalid amount format.
- Invalid date format/value.
- Invalid date range (start after end).
- Note/category too long.
- Transaction not found (delete).
- Failed to save transaction.
- Failed to load data.
- Unexpected error (safe generic fallback).

## 8. Bilingual / RTL UI Behavior

- **L1:** UI supports `fa` (Persian) and `en` (English) in v1.
- **L2:** User can switch language from the UI; selected language persists locally (e.g., local setting) and is applied on restart.
- **L3:** When language is `fa`, layout direction is RTL (`dir="rtl"` / equivalent). When `en`, layout is LTR.
- **L4:** All user-visible UI labels, buttons, form fields, validation messages, empty states, and confirmations have fa/en text.
- **L5:** Persian text is readable (proper font/rendering not broken; no truncated/overlapping text in main flows).
- **L6:** Numeric/date display may be locale-formatted for readability, but stored/transmitted data formats remain canonical (ISO date, integer minor units).
- **L7:** Mixed content (numbers, dates, Latin category names) renders correctly in RTL layout.
- **L8:** No hard-coded user-facing strings outside the i18n mechanism (implementation rule).

## 9. API / Contract Expectations (High-Level)

The frontend and backend are separated. Backend exposes a local API (stack-agnostic contract; compatible with the draft FastAPI + SQLite design).

### 9.1 Endpoints (v1)

| Method | Path | Purpose | Key request/response |
|---|---|---|---|
| `POST` | `/api/transactions` | Create transaction | Body: `type`, `amount_minor`, `date`, `note?`, `category?`. Returns created transaction (HTTP 201). |
| `GET` | `/api/transactions` | List transactions | Minimum: list all (newest first). Returns array. |
| `DELETE` | `/api/transactions/{id}` | Delete transaction (approved) | Deletes by id. Returns 204 or `{id}`. 404 if missing. |
| `GET` | `/api/balance` | Get totals | Returns `total_income_minor`, `total_expense_minor`, `balance_minor` (derived, integer minor units). |
| `GET` | `/api/reports/expenses` | Expense report | Query: `from=YYYY-MM-DD&to=YYYY-MM-DD`. Returns `{from, to, items, total_expense_minor}`. |

### 9.2 Contract Rules
- **C1:** JSON request/response bodies.
- **C2:** Dates use ISO `YYYY-MM-DD`; timestamps use ISO 8601 datetime.
- **C3:** Amount representation is explicit and consistent across all endpoints: integer minor units field `amount_minor` (approved). Max `999,999,999`; no decimals on the wire.
- **C4:** Validation errors use HTTP 400 (or 422) with structured error envelope `{ "error": { "code", "message", "field"? } }`.
- **C5:** Not found uses HTTP 404 with the same structured error envelope (`code=NOT_FOUND`).
- **C6:** Server/storage errors use HTTP 5xx with the same envelope and safe generic message (no stack trace leaked to UI).
- **C7:** Backend owns business rules/calculations; frontend does not recompute authoritative totals except for ephemeral display formatting.
- **C8:** API is local-only in v1 (bound to localhost).

## 10. Acceptance Criteria (PASS/FAIL Checklist)

### 10.1 Transactions
- [ ] **AC-T01 (PASS/FAIL):** Creating an income transaction with valid `type=income`, `amount>0`, valid `date`, optional note/category succeeds and returns/shows the saved transaction.
- [ ] **AC-T02 (PASS/FAIL):** Creating an expense transaction with valid `type=expense`, `amount>0`, valid `date` succeeds and returns/shows the saved transaction.
- [ ] **AC-T03 (PASS/FAIL):** Creating a transaction with missing required field (`type`, `amount`, or `date`) is rejected with a clear bilingual validation message.
- [ ] **AC-T04 (PASS/FAIL):** Creating a transaction with `amount=0`, negative amount, or non-numeric amount is rejected with a clear bilingual validation message.
- [ ] **AC-T05 (PASS/FAIL):** Creating a transaction with invalid date format/value is rejected with a clear bilingual validation message.
- [ ] **AC-T06 (PASS/FAIL):** Creating a transaction with invalid `type` is rejected with a clear bilingual validation message.
- [ ] **AC-T07 (PASS/FAIL):** Optional `note`/`category` can be omitted; empty input is handled safely (stored as null/empty per rule) without error.
- [ ] **AC-T08 (PASS/FAIL):** Overlong `note` or `category` is rejected with a clear bilingual validation message.
- [ ] **AC-T09 (PASS/FAIL):** After successful creation, the transaction appears in the transaction list without manual DB intervention.
- [ ] **AC-T10 (PASS/FAIL):** Transactions persist after app restart (backend/db restart included).

### 10.2 Balance
- [ ] **AC-B01 (PASS/FAIL):** Balance view shows `total_income`, `total_expense`, and `balance`.
- [ ] **AC-B02 (PASS/FAIL):** With no transactions, totals and balance are all zero and UI shows an empty state (not an error).
- [ ] **AC-B03 (PASS/FAIL):** After adding an income transaction, `total_income` and `balance` increase by the exact amount.
- [ ] **AC-B04 (PASS/FAIL):** After adding an expense transaction, `total_expense` increases and `balance` decreases by the exact amount.
- [ ] **AC-B05 (PASS/FAIL):** Balance equals `total_income - total_expense` for a mixed set of transactions.
- [ ] **AC-B06 (PASS/FAIL):** Balance is negative when expenses exceed income, and is displayed correctly (no crash/misformat).
- [ ] **AC-B07 (PASS/FAIL):** Totals use safe money handling (no floating-point drift in representative decimal cases such as 0.1 + 0.2).

### 10.3 Expense Reports
- [ ] **AC-R01 (PASS/FAIL):** User can select `Today`, `This Week`, `This Month`, and `Custom` expense report ranges.
- [ ] **AC-R02 (PASS/FAIL):** Report shows only `expense` transactions (income transactions never appear).
- [ ] **AC-R03 (PASS/FAIL):** Report shows the filtered list and `report_total_expense` for the selected range.
- [ ] **AC-R04 (PASS/FAIL):** `Today` preset includes only expenses whose date equals the current local date.
- [ ] **AC-R05 (PASS/FAIL):** `This Month` preset includes expenses within the current calendar month including month boundaries.
- [ ] **AC-R06 (PASS/FAIL):** `Custom` range includes expenses on both start and end dates (inclusive).
- [ ] **AC-R07 (PASS/FAIL):** Custom range where `start > end` is rejected with a clear bilingual message.
- [ ] **AC-R08 (PASS/FAIL):** Custom range where `start == end` is valid and returns that day's expenses.
- [ ] **AC-R09 (PASS/FAIL):** Range with no matching expenses shows empty state and `report_total_expense = 0`.

### 10.4 Bilingual / RTL
- [ ] **AC-L01 (PASS/FAIL):** User can switch UI language between Persian (`fa`) and English (`en`).
- [ ] **AC-L02 (PASS/FAIL):** Language selection persists after restart.
- [ ] **AC-L03 (PASS/FAIL):** In Persian mode, main layout is RTL and key screens (form, list, balance, report, errors) are readable.
- [ ] **AC-L04 (PASS/FAIL):** In English mode, layout is LTR.
- [ ] **AC-L05 (PASS/FAIL):** Validation and runtime error messages appear in the active language.
- [ ] **AC-L06 (PASS/FAIL):** No untranslated placeholder keys are shown to the user in main flows.

### 10.5 Error Handling / Robustness
- [ ] **AC-E01 (PASS/FAIL):** Invalid input does not crash frontend or backend.
- [ ] **AC-E02 (PASS/FAIL):** Failed save/load shows a clear bilingual error state/message (no silent failure).
- [ ] **AC-E03 (PASS/FAIL):** API validation errors return structured error payloads; frontend renders them as user-friendly messages.
- [ ] **AC-E04 (PASS/FAIL):** Deleting a non-existent transaction returns a clear not-found error.

### 10.6 Separation / Local-Only (Architecture Acceptance)
- [ ] **AC-A01 (PASS/FAIL):** Frontend and backend run as separate components with separate folders/dependencies.
- [ ] **AC-A02 (PASS/FAIL):** App works locally with no external server dependency.
- [ ] **AC-A03 (PASS/FAIL):** Data is stored in local SQLite/local file DB.

### 10.7 Delete (Approved for v1)
- [ ] **AC-D01 (PASS/FAIL):** User can delete an existing transaction after confirmation.
- [ ] **AC-D02 (PASS/FAIL):** After deletion, transaction is removed from list and totals/balance/report update correctly.
- [ ] **AC-D03 (PASS/FAIL):** Deleting is idempotent-safe in UI (no duplicate-delete crash; clear error if already missing).

## 11. Edge Cases

| ID | Edge Case | Expected Behavior |
|---|---|---|
| EC-1 | Amount has decimals (e.g., `10.50`) | Accepted if within precision rule; stored safely as minor units; displayed consistently. |
| EC-2 | Amount has excessive precision (e.g., `10.999`) | Rejected with validation error (no silent rounding). |
| EC-3 | Amount is `0` or negative | Rejected with validation error. |
| EC-4 | Very large amount | Rejected if above max limit; otherwise handled without overflow. |
| EC-5 | Date is leap day (e.g., `2024-02-29`) | Accepted if valid calendar date; invalid leap dates rejected. |
| EC-6 | Custom range start == end | Valid; returns that single day. |
| EC-7 | Custom range start > end | Rejected with bilingual validation error. |
| EC-8 | No transactions exist | Balance/report show zeros and empty states. |
| EC-9 | Report range has no expenses but has incomes | Report shows no expense items and zero report total. |
| EC-10 | Note/category contain Persian/English/mixed text | Accepted, stored, and rendered correctly in both RTL/LTR modes. |
| EC-11 | Note/category whitespace only | Treated as empty (null) after trim. |
| EC-12 | App restart after create/delete | Data and totals remain consistent with DB state. |
| EC-13 | Backend unavailable when frontend calls API | Frontend shows bilingual error state; no crash/blank screen. |
| EC-14 | Duplicate submit / double click on create | UI should prevent or safely handle duplicates; no crash (implementation should guard; test manually). |
| EC-15 | Day boundary (local date) | "Today" and range inclusion use transaction `date` (YYYY-MM-DD) as source; no time-of-day drift. |

## 12. Non-Functional / Quality Requirements (v1-minimal)
- **NFR-1:** Local-only operation; no external network dependency required for core features.
- **NFR-2:** Clear separation of concerns (frontend UI/i18n; backend validation/rules/persistence).
- **NFR-3:** Readable, modular code; small testable changes.
- **NFR-4:** Backend tests cover at least validation and report/balance logic when implemented.
- **NFR-5:** No secrets/tokens required for v1.
- **NFR-6:** Basic accessibility/usability: form labels, focusable controls, visible errors, and usable keyboard submit for main form.

## 13. Approved Decisions (Supervisor — 2026-12-25)

1. **Tech stack (APPROVED):**
   - Frontend: **React + Vite + TypeScript**
   - Backend: **Python + FastAPI + SQLite**
2. **Delete transaction in v1 (APPROVED):** included in UI/API with confirmation; non-existent id returns clear not-found error.
3. **Edit transaction in v1 (APPROVED):** out of scope for v1 (no edit).
4. **Date/time boundary (APPROVED):** transaction `date` stored as ISO `YYYY-MM-DD` (no time); presets use current local calendar date; range comparisons are inclusive.
5. **"This Week" definition (APPROVED):** rolling last 7 days including today (`today - 6 days` .. `today`).
6. **Amount contract format (APPROVED):** backend/API store and exchange integer `amount_minor` (minor units, max `999,999,999`); frontend accepts decimal input (max 2 decimals) and formats for display.
7. **Currency label (APPROVED):** single-currency; a static/generic currency label in UI copy only (no multi-currency domain logic).
8. **Unknown/extra API fields (APPROVED):** rejected with validation error.
9. **API list endpoint (APPROVED):** `GET /api/transactions` minimum lists all, ordered by `date` desc then `created_at` desc.

## 14. Definition of Done (Analysis Deliverable)
- This spec defines v1 scope, user stories, data rules, validation/error behavior, bilingual/RTL behavior, API contract expectations, and PASS/FAIL acceptance criteria.
- No out-of-scope features are included as required v1 work.
- All open decisions are resolved and approved (Section 13).
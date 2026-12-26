from __future__ import annotations

import sqlite3
import uuid
from datetime import datetime, timezone

from app.db.database import db_session
from app.errors import ApiError
from app.schemas.transaction import (
    BalanceOut,
    ExpenseReportOut,
    TransactionCreate,
    TransactionOut,
    ensure_valid_date,
)

_COLUMNS = "id, type, amount_minor, date, note, category, created_at, updated_at"


def _utc_now() -> str:
    return (
        datetime.now(timezone.utc)
        .isoformat(timespec="seconds")
        .replace("+00:00", "Z")
    )


def _row_to_transaction(row: sqlite3.Row) -> TransactionOut:
    return TransactionOut(**dict(row))


def create_transaction(payload: TransactionCreate) -> TransactionOut:
    transaction_id = str(uuid.uuid4())
    now = _utc_now()
    with db_session() as conn:
        conn.execute(
            f"INSERT INTO transactions ({_COLUMNS}) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
            (
                transaction_id,
                payload.type,
                payload.amount_minor,
                payload.date,
                payload.note,
                payload.category,
                now,
                now,
            ),
        )
        row = conn.execute(
            f"SELECT {_COLUMNS} FROM transactions WHERE id = ?", (transaction_id,)
        ).fetchone()
    if row is None:  # pragma: no cover - defensive
        raise ApiError(500, "INTERNAL_ERROR", "Internal server error")
    return _row_to_transaction(row)


def list_transactions() -> list[TransactionOut]:
    with db_session() as conn:
        rows = conn.execute(
            f"SELECT {_COLUMNS} FROM transactions ORDER BY date DESC, created_at DESC, rowid DESC"
        ).fetchall()
    return [_row_to_transaction(row) for row in rows]


def delete_transaction(transaction_id: str) -> None:
    with db_session() as conn:
        cursor = conn.execute(
            "DELETE FROM transactions WHERE id = ?", (transaction_id,)
        )
        deleted = cursor.rowcount
    if deleted == 0:
        raise ApiError(404, "NOT_FOUND", "Transaction not found", field="id")


def get_balance() -> BalanceOut:
    with db_session() as conn:
        row = conn.execute(
            """
            SELECT
                COALESCE(SUM(CASE WHEN type = 'income' THEN amount_minor ELSE 0 END), 0) AS total_income_minor,
                COALESCE(SUM(CASE WHEN type = 'expense' THEN amount_minor ELSE 0 END), 0) AS total_expense_minor
            FROM transactions
            """
        ).fetchone()
    income = int(row["total_income_minor"])
    expense = int(row["total_expense_minor"])
    return BalanceOut(
        total_income_minor=income,
        total_expense_minor=expense,
        balance_minor=income - expense,
    )


def get_expense_report(from_date: str, to_date: str) -> ExpenseReportOut:
    try:
        ensure_valid_date(from_date, "from")
    except ValueError as exc:
        raise ApiError(
            422, "VALIDATION_ERROR", str(exc), field="from", reason="invalid_date"
        ) from None
    try:
        ensure_valid_date(to_date, "to")
    except ValueError as exc:
        raise ApiError(
            422, "VALIDATION_ERROR", str(exc), field="to", reason="invalid_date"
        ) from None
    if from_date > to_date:
        raise ApiError(
            422,
            "VALIDATION_ERROR",
            "from must be earlier than or equal to to",
            field="from",
            reason="inverted_range",
        )

    with db_session() as conn:
        rows = conn.execute(
            f"""
            SELECT {_COLUMNS} FROM transactions
            WHERE type = 'expense' AND date >= ? AND date <= ?
            ORDER BY date DESC, created_at DESC, rowid DESC
            """,
            (from_date, to_date),
        ).fetchall()
    items = [_row_to_transaction(row) for row in rows]
    total = sum(item.amount_minor for item in items)
    return ExpenseReportOut(
        **{"from": from_date},
        to=to_date,
        items=items,
        total_expense_minor=total,
    )

from __future__ import annotations

import logging
import os
import sqlite3
from contextlib import contextmanager
from pathlib import Path
from typing import Iterator

from app.errors import ApiError

logger = logging.getLogger("pft.db")

DEFAULT_DB_PATH = Path(__file__).resolve().parents[2] / "data" / "pft.sqlite3"

SCHEMA = """
CREATE TABLE IF NOT EXISTS transactions (
    id TEXT PRIMARY KEY,
    type TEXT NOT NULL CHECK (type IN ('income', 'expense')),
    amount_minor INTEGER NOT NULL CHECK (amount_minor > 0 AND amount_minor <= 999999999),
    date TEXT NOT NULL,
    note TEXT,
    category TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_transactions_date ON transactions(date DESC);
"""


def get_db_path() -> Path:
    """Resolve the SQLite path (PFT_DB_PATH overrides for tests/dev)."""
    override = os.environ.get("PFT_DB_PATH")
    return Path(override) if override else DEFAULT_DB_PATH


def connect() -> sqlite3.Connection:
    path = get_db_path()
    path.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(path)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


def _storage_error() -> ApiError:
    """Safe, CORS-covered error for any local storage failure (details go to logs only)."""
    return ApiError(500, "INTERNAL_ERROR", "Internal server error")


def _safe_rollback(conn: sqlite3.Connection) -> None:
    try:
        conn.rollback()
    except sqlite3.Error:
        logger.debug("SQLite rollback failed", exc_info=True)


def _safe_close(conn: sqlite3.Connection) -> None:
    try:
        conn.close()
    except sqlite3.Error:
        logger.debug("SQLite close failed", exc_info=True)


@contextmanager
def db_session() -> Iterator[sqlite3.Connection]:
    try:
        conn = connect()
    except (sqlite3.Error, OSError):
        logger.exception("Database connection/initialization error")
        raise _storage_error() from None

    try:
        yield conn
        conn.commit()
    except ApiError:
        _safe_rollback(conn)
        raise
    except sqlite3.Error:
        _safe_rollback(conn)
        logger.exception("SQLite operation error")
        raise _storage_error() from None
    except Exception:
        _safe_rollback(conn)
        raise
    finally:
        _safe_close(conn)


def init_db() -> None:
    with db_session() as conn:
        conn.executescript(SCHEMA)

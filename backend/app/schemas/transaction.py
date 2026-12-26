from __future__ import annotations

import re
from datetime import date
from typing import Literal, Optional

from pydantic import BaseModel, ConfigDict, Field, StrictInt, field_validator

DATE_RE = re.compile(r"^[0-9]{4}-[0-9]{2}-[0-9]{2}$")
MAX_AMOUNT_MINOR = 999_999_999
NOTE_MAX = 200
CATEGORY_MAX = 50

TransactionType = Literal["income", "expense"]


def ensure_valid_date(value: str, field_name: str = "date") -> str:
    """Validate an ISO calendar date string (YYYY-MM-DD)."""
    if not isinstance(value, str) or not DATE_RE.match(value):
        raise ValueError(f"{field_name} must be in YYYY-MM-DD format")
    try:
        date.fromisoformat(value)
    except ValueError:
        raise ValueError(f"{field_name} is not a valid calendar date") from None
    return value


def _clean_optional_text(value: object, max_len: int, field_name: str) -> Optional[str]:
    if value is None:
        return None
    if not isinstance(value, str):
        raise ValueError(f"{field_name} must be a string")
    cleaned = value.strip()
    if not cleaned:
        return None
    if len(cleaned) > max_len:
        raise ValueError(f"{field_name} must be at most {max_len} characters")
    return cleaned


class TransactionCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    type: TransactionType
    amount_minor: StrictInt = Field(gt=0, le=MAX_AMOUNT_MINOR)
    date: str
    note: Optional[str] = None
    category: Optional[str] = None

    @field_validator("date")
    @classmethod
    def _validate_date(cls, value: str) -> str:
        return ensure_valid_date(value, "date")

    @field_validator("note", mode="before")
    @classmethod
    def _validate_note(cls, value: object) -> Optional[str]:
        return _clean_optional_text(value, NOTE_MAX, "note")

    @field_validator("category", mode="before")
    @classmethod
    def _validate_category(cls, value: object) -> Optional[str]:
        return _clean_optional_text(value, CATEGORY_MAX, "category")


class TransactionOut(BaseModel):
    id: str
    type: TransactionType
    amount_minor: int
    date: str
    note: Optional[str] = None
    category: Optional[str] = None
    created_at: str
    updated_at: str


class BalanceOut(BaseModel):
    total_income_minor: int
    total_expense_minor: int
    balance_minor: int


class ExpenseReportOut(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    from_: str = Field(alias="from", serialization_alias="from")
    to: str
    items: list[TransactionOut]
    total_expense_minor: int

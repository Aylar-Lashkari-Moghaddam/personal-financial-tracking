from __future__ import annotations

from typing import Any


class ApiError(Exception):
    """Domain/API error rendered as the structured error envelope."""

    def __init__(
        self,
        status_code: int,
        code: str,
        message: str,
        field: str | None = None,
        reason: str | None = None,
    ) -> None:
        super().__init__(message)
        self.status_code = status_code
        self.code = code
        self.message = message
        self.field = field
        self.reason = reason

    def to_payload(self) -> dict[str, Any]:
        error: dict[str, Any] = {"code": self.code, "message": self.message}
        if self.field:
            error["field"] = self.field
        if self.reason:
            error["reason"] = self.reason
        return {"error": error}

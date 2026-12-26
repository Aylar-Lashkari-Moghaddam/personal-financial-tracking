from __future__ import annotations

from collections.abc import Collection

from fastapi import Request

from app.errors import ApiError


def reject_unknown_query_params(
    request: Request, allowed: Collection[str] = ()
) -> None:
    """Reject any query parameter outside the endpoint's documented allowlist."""
    for key in request.query_params:
        if key not in allowed:
            raise ApiError(
                422,
                "VALIDATION_ERROR",
                f"Unknown query parameter: {key}",
                field=key,
            )

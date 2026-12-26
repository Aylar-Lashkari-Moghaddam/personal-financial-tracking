from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Query, Request

from app.api.query import reject_unknown_query_params
from app.schemas.transaction import ExpenseReportOut
from app.services import transaction_service

router = APIRouter(prefix="/api/reports", tags=["reports"])


@router.get("/expenses", response_model=ExpenseReportOut)
def expense_report(
    request: Request,
    from_: Annotated[str, Query(alias="from")],
    to: Annotated[str, Query()],
) -> ExpenseReportOut:
    reject_unknown_query_params(request, allowed=("from", "to"))
    return transaction_service.get_expense_report(from_, to)

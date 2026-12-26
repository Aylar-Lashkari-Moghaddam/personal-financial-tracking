from __future__ import annotations

from fastapi import APIRouter, Request

from app.api.query import reject_unknown_query_params
from app.schemas.transaction import BalanceOut
from app.services import transaction_service

router = APIRouter(prefix="/api/balance", tags=["balance"])


@router.get("", response_model=BalanceOut)
def get_balance(request: Request) -> BalanceOut:
    reject_unknown_query_params(request)
    return transaction_service.get_balance()

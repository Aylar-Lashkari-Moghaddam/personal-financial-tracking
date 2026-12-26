from __future__ import annotations

from fastapi import APIRouter, Request, Response, status

from app.api.query import reject_unknown_query_params
from app.schemas.transaction import TransactionCreate, TransactionOut
from app.services import transaction_service

router = APIRouter(prefix="/api/transactions", tags=["transactions"])


@router.post("", response_model=TransactionOut, status_code=status.HTTP_201_CREATED)
def create_transaction(
    payload: TransactionCreate, request: Request
) -> TransactionOut:
    reject_unknown_query_params(request)
    return transaction_service.create_transaction(payload)


@router.get("", response_model=list[TransactionOut])
def list_transactions(request: Request) -> list[TransactionOut]:
    reject_unknown_query_params(request)
    return transaction_service.list_transactions()


@router.delete("/{transaction_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_transaction(transaction_id: str, request: Request) -> Response:
    reject_unknown_query_params(request)
    transaction_service.delete_transaction(transaction_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)

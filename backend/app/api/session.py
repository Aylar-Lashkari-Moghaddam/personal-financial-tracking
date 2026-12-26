from __future__ import annotations

import asyncio
import uuid
from collections.abc import AsyncIterator

from fastapi import APIRouter, Request
from fastapi.responses import StreamingResponse
from pydantic import BaseModel

from app.api.query import reject_unknown_query_params
from app.services.session_tracker import tracker

router = APIRouter(prefix="/api/session", tags=["session"])

# Keeps the connection flowing so closed tabs are detected promptly.
PING_INTERVAL_SECONDS = 2.0


class SessionStatusOut(BaseModel):
    active_clients: int


@router.get("/status", response_model=SessionStatusOut)
def get_session_status(request: Request) -> SessionStatusOut:
    reject_unknown_query_params(request)
    return SessionStatusOut(active_clients=tracker.active_count())


async def _event_stream() -> AsyncIterator[str]:
    client_id = uuid.uuid4().hex
    tracker.connect(client_id)
    try:
        yield ": connected\n\n"
        while True:
            await asyncio.sleep(PING_INTERVAL_SECONDS)
            yield ": ping\n\n"
    finally:
        tracker.disconnect(client_id)


@router.get("/stream")
async def session_stream(request: Request) -> StreamingResponse:
    """Server-Sent Events presence stream: one connection per open app tab.

    Starlette cancels the stream when the client disconnects, which runs the
    generator's ``finally`` and removes the tab from the tracker.
    """
    reject_unknown_query_params(request)
    return StreamingResponse(
        _event_stream(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )

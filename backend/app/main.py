from __future__ import annotations

import logging
from contextlib import asynccontextmanager
from typing import Any

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException
from starlette.types import ASGIApp, Receive, Scope, Send

from app.api import balance, reports, session, transactions
from app.api.query import reject_unknown_query_params
from app.db.database import init_db
from app.errors import ApiError

logger = logging.getLogger("pft")

LOCAL_FRONTEND_ORIGINS = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    # Production build served locally via `npm run preview`.
    "http://localhost:4173",
    "http://127.0.0.1:4173",
]


class SafeUnhandledErrorMiddleware:
    """Catch unexpected errors inside the CORS layer and render a safe envelope."""

    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        response_started = False

        async def send_wrapper(message: Any) -> None:
            nonlocal response_started
            if message["type"] == "http.response.start":
                response_started = True
            await send(message)

        try:
            await self.app(scope, receive, send_wrapper)
        except Exception:
            logger.exception("Unhandled backend error")
            if response_started:
                raise
            response = JSONResponse(
                status_code=500,
                content={
                    "error": {
                        "code": "INTERNAL_ERROR",
                        "message": "Internal server error",
                    }
                },
            )
            await response(scope, receive, send)


@asynccontextmanager
async def lifespan(_: FastAPI):
    init_db()
    yield


def _validation_field(error: dict[str, Any]) -> str | None:
    loc = [part for part in error.get("loc", ()) if part not in ("body", "query", "path")]
    if not loc:
        return None
    return str(loc[-1])


def create_app() -> FastAPI:
    app = FastAPI(
        title="Personal Financial Tracking API",
        version="1.0.0",
        lifespan=lifespan,
    )
    # add_middleware inserts at the front: register the error guard first so
    # CORS is the outer layer and can add headers to guarded 500 responses.
    app.add_middleware(SafeUnhandledErrorMiddleware)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=LOCAL_FRONTEND_ORIGINS,
        allow_credentials=False,
        allow_methods=["GET", "POST", "DELETE", "OPTIONS"],
        allow_headers=["Content-Type"],
    )

    @app.exception_handler(ApiError)
    async def api_error_handler(_: Request, exc: ApiError) -> JSONResponse:
        return JSONResponse(status_code=exc.status_code, content=exc.to_payload())

    @app.exception_handler(RequestValidationError)
    async def validation_error_handler(
        _: Request, exc: RequestValidationError
    ) -> JSONResponse:
        errors = exc.errors()
        first = errors[0] if errors else {"msg": "Invalid request", "loc": ()}
        message = str(first.get("msg", "Invalid request"))
        if message.startswith("Value error, "):
            message = message.removeprefix("Value error, ")
        payload: dict[str, Any] = {
            "error": {
                "code": "VALIDATION_ERROR",
                "message": message,
            }
        }
        field = _validation_field(first)
        if field:
            payload["error"]["field"] = field
            if field in ("from", "to") and first.get("type") == "missing":
                payload["error"]["reason"] = "missing"
        return JSONResponse(status_code=422, content=payload)

    @app.exception_handler(StarletteHTTPException)
    async def http_error_handler(
        _: Request, exc: StarletteHTTPException
    ) -> JSONResponse:
        if exc.status_code == 404:
            code, message = "NOT_FOUND", "Resource not found"
        elif exc.status_code == 405:
            code, message = "METHOD_NOT_ALLOWED", "Method not allowed"
        else:
            code, message = "HTTP_ERROR", str(exc.detail)
        return JSONResponse(
            status_code=exc.status_code,
            content={"error": {"code": code, "message": message}},
            headers=getattr(exc, "headers", None),
        )

    @app.exception_handler(Exception)
    async def unhandled_error_handler(_: Request, exc: Exception) -> JSONResponse:
        logger.exception("Unhandled backend error", exc_info=exc)
        return JSONResponse(
            status_code=500,
            content={
                "error": {
                    "code": "INTERNAL_ERROR",
                    "message": "Internal server error",
                }
            },
        )

    app.include_router(transactions.router)
    app.include_router(balance.router)
    app.include_router(reports.router)
    app.include_router(session.router)

    @app.get("/api/health", tags=["health"])
    def health(request: Request) -> dict[str, str]:
        reject_unknown_query_params(request)
        return {"status": "ok"}

    return app


app = create_app()

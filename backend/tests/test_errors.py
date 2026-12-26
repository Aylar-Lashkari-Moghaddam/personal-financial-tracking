from __future__ import annotations

import sqlite3

from conftest import make_transaction


def test_unknown_route_returns_structured_404(client):
    response = client.get("/api/does-not-exist")
    assert response.status_code == 404
    assert response.json()["error"]["code"] == "NOT_FOUND"


def test_wrong_method_returns_structured_405(client):
    response = client.put("/api/transactions", json={})
    assert response.status_code == 405
    assert response.json()["error"]["code"] == "METHOD_NOT_ALLOWED"


def test_unknown_query_parameter_on_report_rejected(client):
    response = client.get(
        "/api/reports/expenses",
        params={"from": "2026-12-01", "to": "2026-12-31", "extra": "nope"},
    )
    assert response.status_code == 422
    body = response.json()
    assert body["error"]["code"] == "VALIDATION_ERROR"
    assert body["error"]["field"] == "extra"


def test_unknown_query_parameter_on_list_and_balance_rejected(client):
    for path in ("/api/transactions", "/api/balance"):
        response = client.get(path, params={"extra": "nope"})
        assert response.status_code == 422, path
        assert response.json()["error"]["code"] == "VALIDATION_ERROR"
        assert response.json()["error"]["field"] == "extra"


def test_unknown_query_parameter_on_create_rejected(client):
    response = client.post(
        "/api/transactions",
        params={"extra": "nope"},
        json={"type": "income", "amount_minor": 100, "date": "2026-12-25"},
    )
    assert response.status_code == 422
    assert response.json()["error"]["field"] == "extra"
    assert client.get("/api/transactions").json() == []


def test_leap_day_is_accepted_and_non_leap_feb_29_rejected(client):
    accepted = make_transaction(
        client, type="expense", amount_minor=100, date="2024-02-29"
    )
    assert accepted["date"] == "2024-02-29"

    rejected = client.post(
        "/api/transactions",
        json={"type": "expense", "amount_minor": 100, "date": "2025-02-29"},
    )
    assert rejected.status_code == 422
    assert rejected.json()["error"]["code"] == "VALIDATION_ERROR"
    assert rejected.json()["error"]["field"] == "date"


def test_storage_failure_returns_safe_structured_500_with_cors(client, monkeypatch):
    from app.db import database

    def failing_connect():
        raise sqlite3.OperationalError("disk I/O error: sensitive detail")

    monkeypatch.setattr(database, "connect", failing_connect)

    response = client.post(
        "/api/transactions",
        headers={"Origin": "http://127.0.0.1:5173"},
        json={"type": "income", "amount_minor": 100, "date": "2026-12-25"},
    )
    assert response.status_code == 500
    assert response.json() == {
        "error": {"code": "INTERNAL_ERROR", "message": "Internal server error"}
    }
    assert "sensitive" not in response.text
    assert (
        response.headers.get("access-control-allow-origin")
        == "http://127.0.0.1:5173"
    )


def test_directory_failure_returns_safe_structured_500_with_cors(client, monkeypatch):
    from app.db import database

    def failing_connect():
        raise PermissionError("access denied: sensitive path detail")

    monkeypatch.setattr(database, "connect", failing_connect)

    response = client.get(
        "/api/balance", headers={"Origin": "http://127.0.0.1:5173"}
    )
    assert response.status_code == 500
    assert response.json() == {
        "error": {"code": "INTERNAL_ERROR", "message": "Internal server error"}
    }
    assert "sensitive" not in response.text
    assert (
        response.headers.get("access-control-allow-origin")
        == "http://127.0.0.1:5173"
    )


def test_unexpected_exception_returns_safe_500_with_cors(client, monkeypatch):
    from app.services import transaction_service

    def failing_balance():
        raise RuntimeError("unexpected sensitive detail")

    monkeypatch.setattr(transaction_service, "get_balance", failing_balance)

    response = client.get(
        "/api/balance", headers={"Origin": "http://127.0.0.1:5173"}
    )
    assert response.status_code == 500
    assert response.json() == {
        "error": {"code": "INTERNAL_ERROR", "message": "Internal server error"}
    }
    assert "sensitive" not in response.text
    assert (
        response.headers.get("access-control-allow-origin")
        == "http://127.0.0.1:5173"
    )


def test_preview_origins_are_allowed(client):
    for origin in ("http://127.0.0.1:4173", "http://localhost:4173"):
        response = client.get("/api/balance", headers={"Origin": origin})
        assert response.status_code == 200
        assert response.headers.get("access-control-allow-origin") == origin


def test_unallowed_origin_gets_no_cors_header(client):
    response = client.get(
        "/api/balance", headers={"Origin": "http://evil.example"}
    )
    assert response.status_code == 200
    assert "access-control-allow-origin" not in response.headers

from __future__ import annotations

import pytest

from conftest import make_transaction


def test_create_income_transaction(client):
    response = client.post(
        "/api/transactions",
        json={"type": "income", "amount_minor": 500000, "date": "2026-12-25"},
    )
    assert response.status_code == 201
    body = response.json()
    assert body["type"] == "income"
    assert body["amount_minor"] == 500000
    assert body["date"] == "2026-12-25"
    assert body["note"] is None
    assert body["category"] is None
    assert body["id"]
    assert body["created_at"].endswith("Z")
    assert body["updated_at"].endswith("Z")


def test_create_expense_trims_optional_fields(client):
    response = client.post(
        "/api/transactions",
        json={
            "type": "expense",
            "amount_minor": 1250,
            "date": "2026-12-25",
            "note": "  Lunch  ",
            "category": "  Food ",
        },
    )
    assert response.status_code == 201
    body = response.json()
    assert body["note"] == "Lunch"
    assert body["category"] == "Food"


def test_blank_optional_fields_become_null(client):
    body = make_transaction(client, note="   ", category="")
    assert body["note"] is None
    assert body["category"] is None


def test_list_transactions_ordered_newest_first(client):
    make_transaction(client, type="expense", amount_minor=100, date="2026-12-01")
    make_transaction(client, type="income", amount_minor=200, date="2026-12-20")
    make_transaction(client, type="expense", amount_minor=300, date="2026-12-10")

    response = client.get("/api/transactions")
    assert response.status_code == 200
    dates = [item["date"] for item in response.json()]
    assert dates == ["2026-12-20", "2026-12-10", "2026-12-01"]


def test_list_same_date_orders_newest_created_first(client):
    ids = [
        make_transaction(client, note=f"same-day-{index}", date="2026-12-25")["id"]
        for index in range(3)
    ]

    response = client.get("/api/transactions")
    assert response.status_code == 200
    assert [item["id"] for item in response.json()] == list(reversed(ids))


@pytest.mark.parametrize(
    "payload",
    [
        {"amount_minor": 100, "date": "2026-12-25"},
        {"type": "income", "date": "2026-12-25"},
        {"type": "income", "amount_minor": 100},
        {"type": "transfer", "amount_minor": 100, "date": "2026-12-25"},
        {"type": "income", "amount_minor": 0, "date": "2026-12-25"},
        {"type": "income", "amount_minor": -5, "date": "2026-12-25"},
        {"type": "income", "amount_minor": "100", "date": "2026-12-25"},
        {"type": "income", "amount_minor": 10.5, "date": "2026-12-25"},
        {"type": "income", "amount_minor": True, "date": "2026-12-25"},
        {"type": "income", "amount_minor": 1_000_000_000, "date": "2026-12-25"},
        {"type": "income", "amount_minor": 100, "date": "25-12-2026"},
        {"type": "income", "amount_minor": 100, "date": "2026-13-01"},
        {"type": "income", "amount_minor": 100, "date": "2026-02-30"},
        {"type": "income", "amount_minor": 100, "date": "2026-12-25", "note": "x" * 201},
        {
            "type": "income",
            "amount_minor": 100,
            "date": "2026-12-25",
            "category": "x" * 51,
        },
        {
            "type": "income",
            "amount_minor": 100,
            "date": "2026-12-25",
            "unexpected": "nope",
        },
    ],
)
def test_invalid_transaction_rejected_with_structured_error(client, payload):
    response = client.post("/api/transactions", json=payload)
    assert response.status_code in (400, 422)
    body = response.json()
    assert body["error"]["code"] == "VALIDATION_ERROR"
    assert isinstance(body["error"]["message"], str)
    assert body["error"]["message"]


def test_invalid_json_body_returns_structured_error(client):
    response = client.post(
        "/api/transactions",
        content="{not-json",
        headers={"Content-Type": "application/json"},
    )
    assert response.status_code == 422
    assert response.json()["error"]["code"] == "VALIDATION_ERROR"


def test_delete_transaction(client):
    created = make_transaction(client)
    response = client.delete(f"/api/transactions/{created['id']}")
    assert response.status_code == 204
    assert client.get("/api/transactions").json() == []


def test_delete_missing_transaction_returns_404(client):
    response = client.delete("/api/transactions/does-not-exist")
    assert response.status_code == 404
    body = response.json()
    assert body["error"]["code"] == "NOT_FOUND"
    assert body["error"]["field"] == "id"


def test_persistence_across_app_restart(tmp_path, monkeypatch):
    monkeypatch.setenv("PFT_DB_PATH", str(tmp_path / "persist.sqlite3"))

    from fastapi.testclient import TestClient

    from app.db.database import init_db
    from app.main import create_app

    init_db()
    with TestClient(create_app()) as first_client:
        created = make_transaction(
            first_client, type="income", amount_minor=4200, date="2026-12-24"
        )

    with TestClient(create_app()) as second_client:
        items = second_client.get("/api/transactions").json()
        assert len(items) == 1
        assert items[0]["id"] == created["id"]
        assert items[0]["amount_minor"] == 4200

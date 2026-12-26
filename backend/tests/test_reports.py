from __future__ import annotations

from conftest import make_transaction


def _seed(client):
    make_transaction(client, type="income", amount_minor=99900, date="2026-12-10")
    make_transaction(client, type="expense", amount_minor=10000, date="2026-12-01")
    make_transaction(client, type="expense", amount_minor=25000, date="2026-12-15")
    make_transaction(client, type="expense", amount_minor=5000, date="2026-12-31")


def test_report_returns_only_expenses_in_inclusive_range(client):
    _seed(client)
    response = client.get(
        "/api/reports/expenses", params={"from": "2026-12-01", "to": "2026-12-15"}
    )
    assert response.status_code == 200
    body = response.json()
    assert body["from"] == "2026-12-01"
    assert body["to"] == "2026-12-15"
    assert [item["date"] for item in body["items"]] == ["2026-12-15", "2026-12-01"]
    assert all(item["type"] == "expense" for item in body["items"])
    assert body["total_expense_minor"] == 35000


def test_report_single_day_range(client):
    _seed(client)
    response = client.get(
        "/api/reports/expenses", params={"from": "2026-12-15", "to": "2026-12-15"}
    )
    assert response.status_code == 200
    body = response.json()
    assert len(body["items"]) == 1
    assert body["total_expense_minor"] == 25000


def test_report_empty_range(client):
    _seed(client)
    response = client.get(
        "/api/reports/expenses", params={"from": "2025-01-01", "to": "2025-01-31"}
    )
    assert response.status_code == 200
    body = response.json()
    assert body["items"] == []
    assert body["total_expense_minor"] == 0


def test_report_rejects_inverted_range(client):
    response = client.get(
        "/api/reports/expenses", params={"from": "2026-12-31", "to": "2026-12-01"}
    )
    assert response.status_code == 422
    body = response.json()
    assert body["error"]["code"] == "VALIDATION_ERROR"
    assert body["error"]["field"] == "from"
    assert body["error"]["reason"] == "inverted_range"


def test_report_rejects_missing_or_invalid_dates(client):
    missing = client.get("/api/reports/expenses", params={"from": "2026-12-01"})
    assert missing.status_code == 422
    assert missing.json()["error"]["code"] == "VALIDATION_ERROR"
    assert missing.json()["error"]["field"] == "to"
    assert missing.json()["error"]["reason"] == "missing"

    invalid = client.get(
        "/api/reports/expenses", params={"from": "2026-02-30", "to": "2026-12-01"}
    )
    assert invalid.status_code == 422
    assert invalid.json()["error"]["code"] == "VALIDATION_ERROR"
    assert invalid.json()["error"]["field"] == "from"
    assert invalid.json()["error"]["reason"] == "invalid_date"

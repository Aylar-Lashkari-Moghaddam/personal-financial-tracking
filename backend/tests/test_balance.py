from __future__ import annotations

from conftest import make_transaction


def test_balance_empty_is_zero(client):
    response = client.get("/api/balance")
    assert response.status_code == 200
    assert response.json() == {
        "total_income_minor": 0,
        "total_expense_minor": 0,
        "balance_minor": 0,
    }


def test_balance_mixed_transactions(client):
    make_transaction(client, type="income", amount_minor=10000, date="2026-12-20")
    make_transaction(client, type="expense", amount_minor=300, date="2026-12-21")
    make_transaction(client, type="expense", amount_minor=200, date="2026-12-22")

    assert client.get("/api/balance").json() == {
        "total_income_minor": 10000,
        "total_expense_minor": 500,
        "balance_minor": 9500,
    }


def test_balance_negative_when_expenses_exceed_income(client):
    make_transaction(client, type="income", amount_minor=100, date="2026-12-20")
    make_transaction(client, type="expense", amount_minor=500, date="2026-12-21")
    assert client.get("/api/balance").json() == {
        "total_income_minor": 100,
        "total_expense_minor": 500,
        "balance_minor": -400,
    }


def test_balance_updates_after_delete(client):
    income = make_transaction(
        client, type="income", amount_minor=1000, date="2026-12-20"
    )
    make_transaction(client, type="expense", amount_minor=250, date="2026-12-21")

    assert client.delete(f"/api/transactions/{income['id']}").status_code == 204
    assert client.get("/api/balance").json() == {
        "total_income_minor": 0,
        "total_expense_minor": 250,
        "balance_minor": -250,
    }


def test_integer_money_has_no_float_drift(client):
    # 0.1 + 0.2 = 0.3 represented in minor units without drift.
    make_transaction(client, type="expense", amount_minor=10, date="2026-12-20")
    make_transaction(client, type="expense", amount_minor=20, date="2026-12-21")
    assert client.get("/api/balance").json()["total_expense_minor"] == 30

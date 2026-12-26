from __future__ import annotations

from typing import Any

import pytest
from fastapi.testclient import TestClient


@pytest.fixture()
def client(tmp_path, monkeypatch):
    db_path = tmp_path / "test.sqlite3"
    monkeypatch.setenv("PFT_DB_PATH", str(db_path))

    from app.db.database import init_db
    from app.main import create_app

    init_db()
    with TestClient(create_app()) as test_client:
        yield test_client


def make_transaction(client: TestClient, **overrides: Any) -> dict[str, Any]:
    payload: dict[str, Any] = {
        "type": "expense",
        "amount_minor": 1250,
        "date": "2026-12-25",
    }
    payload.update(overrides)
    response = client.post("/api/transactions", json=payload)
    assert response.status_code == 201, response.text
    return response.json()

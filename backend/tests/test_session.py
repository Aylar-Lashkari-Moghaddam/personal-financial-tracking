from __future__ import annotations

import pytest

from app.services.session_tracker import SessionTracker


@pytest.fixture()
def fresh_tracker(monkeypatch):
    from app.api import session as session_api

    tracker = SessionTracker()
    monkeypatch.setattr(session_api, "tracker", tracker)
    return tracker


def test_session_tracker_counts_connections():
    tracker = SessionTracker()
    assert tracker.active_count() == 0

    tracker.connect("tab-1")
    tracker.connect("tab-2")
    assert tracker.active_count() == 2

    tracker.disconnect("tab-1")
    assert tracker.active_count() == 1

    tracker.disconnect("tab-2")
    tracker.disconnect("missing")
    assert tracker.active_count() == 0


def test_session_status_starts_empty(client, fresh_tracker):
    response = client.get("/api/session/status")
    assert response.status_code == 200
    assert response.json() == {"active_clients": 0}


def test_session_status_reflects_active_tabs(client, fresh_tracker):
    fresh_tracker.connect("tab-1")
    try:
        response = client.get("/api/session/status")
        assert response.status_code == 200
        assert response.json() == {"active_clients": 1}
    finally:
        fresh_tracker.disconnect("tab-1")

    response = client.get("/api/session/status")
    assert response.json() == {"active_clients": 0}


def test_session_endpoints_reject_unknown_query_params(client, fresh_tracker):
    status_response = client.get("/api/session/status", params={"extra": "1"})
    assert status_response.status_code == 422
    assert status_response.json()["error"]["code"] == "VALIDATION_ERROR"
    assert status_response.json()["error"]["field"] == "extra"

    stream_response = client.get("/api/session/stream", params={"extra": "1"})
    assert stream_response.status_code == 422
    assert stream_response.json()["error"]["code"] == "VALIDATION_ERROR"
    assert stream_response.json()["error"]["field"] == "extra"

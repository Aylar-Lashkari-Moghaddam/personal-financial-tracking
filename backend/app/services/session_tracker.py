from __future__ import annotations

import threading


class SessionTracker:
    """In-memory registry of live frontend tabs (one presence stream per tab)."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._clients: set[str] = set()

    def connect(self, client_id: str) -> None:
        with self._lock:
            self._clients.add(client_id)

    def disconnect(self, client_id: str) -> None:
        with self._lock:
            self._clients.discard(client_id)

    def active_count(self) -> int:
        with self._lock:
            return len(self._clients)


tracker = SessionTracker()

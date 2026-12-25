from pathlib import Path

import pytest
from cryptography.fernet import Fernet
from fastapi.testclient import TestClient
from test_app import login, open_app

from app.core.protection import FailedAttempts


def test_every_answer_has_security_headers(client: TestClient) -> None:
    for path in ("/api/health", "/api/state", "/api/nothing"):
        headers = client.get(path).headers
        assert headers["X-Content-Type-Options"] == "nosniff" and headers["X-Frame-Options"] == "DENY"
        assert "frame-ancestors 'none'" in headers["Content-Security-Policy"]


def test_password_guessing_is_slowed_down(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("NETRA_PASSWORD", "adminpass")
    with open_app() as app:
        for _ in range(12):
            assert app.get("/api/state").status_code == 401, "asking without a password is not a guess"
        for _ in range(10):
            assert app.get("/api/state", headers=login("wrong")).status_code == 401
        refused = app.get("/api/state", headers=login("adminpass"))
        assert refused.status_code == 429 and refused.headers["Retry-After"] == "60"
        assert app.get("/api/health").status_code == 200


def test_failed_attempts_are_forgotten() -> None:
    attempts = FailedAttempts(limit=1, window=0, most_addresses=2)
    attempts.failed("a")
    assert not attempts.blocked("a")
    attempts = FailedAttempts(limit=1, most_addresses=2)
    for address in ("a", "b", "c"):
        attempts.failed(address)
    assert [attempts.blocked(a) for a in ("a", "b", "c")] == [False, True, True]


def test_ready_needs_the_database(monkeypatch: pytest.MonkeyPatch, tmp_path: Path) -> None:
    with open_app() as app:
        assert app.get("/api/ready").json() == {"ok": True}
    from app.services.workspace import Workspace
    from app.storage.database import WorkspaceStore
    from app.storage.vault import FileVault

    def store(folder: Path) -> WorkspaceStore:
        from sqlalchemy import create_engine

        engine = create_engine(f"sqlite:///{(folder / 'netra.db').as_posix()}")
        return WorkspaceStore(engine, FileVault(Fernet.generate_key().decode(), tmp_path))

    assert store(tmp_path).answers()
    with open_app() as app:
        app.app.state.workspace = Workspace({}, store(tmp_path / "missing"))
        assert app.get("/api/ready").status_code == 503

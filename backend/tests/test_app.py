import base64
import os
import subprocess
import sys
from pathlib import Path

import pytest
from celery.contrib.testing.worker import start_worker
from conftest import load_fixture
from cryptography.fernet import Fernet
from fastapi.testclient import TestClient
from git import Actor, Repo

from app import cli
from app.core.access import read_host
from app.main import create_app
from app.scanning import engines
from app.scanning.scanner import scan_repository
from app.storage.vault import FileVault, StorageError
from app.worker.celery_app import celery_app

BACKEND = Path(__file__).parents[1]
#: Set to a PostgreSQL address to run the storage tests there as well. SQLite is always used.
DATABASES = ["sqlite", *([os.environ["TEST_POSTGRES_URL"]] if "TEST_POSTGRES_URL" in os.environ else [])]


def login(password: str) -> dict[str, str]:
    return {"Authorization": "Basic " + base64.b64encode(f"me:{password}".encode()).decode()}


def open_app() -> TestClient:
    return TestClient(create_app(), base_url="http://localhost")


def test_only_this_computer_by_default(client: TestClient) -> None:
    assert client.get("/api/state", headers={"Host": "evil.example"}).status_code == 403
    assert client.get("/api/health", headers={"Host": "evil.example"}).status_code == 200
    assert client.post("/api/voice/session", headers={"Origin": "http://evil.example"}).status_code == 403
    assert client.get("/api/nothing").status_code == 404


def test_a_network_address_needs_a_password(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("HOST", "0.0.0.0")
    with pytest.raises(RuntimeError, match="NETRA_PASSWORD"):
        read_host()


def test_administrators_and_viewers(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("NETRA_PASSWORD", "adminpass")
    monkeypatch.setenv("NETRA_VIEWER_PASSWORD", "viewpass")
    decide = ("/api/remediations/REM-001/decision", {"decision": "approved"})
    with open_app() as app:
        assert app.get("/api/state").status_code == 401
        assert app.get("/api/state", headers=login("wrong")).status_code == 401
        assert app.get("/api/state", headers=login("viewpass")).status_code == 200
        assert app.post(decide[0], json=decide[1], headers=login("viewpass")).status_code == 403
        assert app.post(decide[0], json=decide[1], headers=login("adminpass")).status_code == 200


def test_large_and_broken_requests(client: TestClient) -> None:
    assert client.post("/api/orchestrate", content=b"x" * (4 * 1024 * 1024 + 1)).status_code == 413
    assert client.post("/api/orchestrate", content=b"{").json() == {"error": "Please enter a valid command."}


def test_questions_without_a_key_are_explained(client: TestClient) -> None:
    reply = client.post("/api/orchestrate", json={"command": "What first?"})
    assert reply.status_code == 503 and "GEMINI_API_KEY" in reply.json()["error"]
    assert reply.json()["state"]["commandHistory"][-1]["role"] == "error"
    assert "GEMINI_API_KEY" in client.post("/api/employees/EMP-01/assign", json={"task": "Look"}).json()["error"]


@pytest.mark.parametrize("database", DATABASES)
def test_the_workspace_survives_a_restart(database: str, monkeypatch: pytest.MonkeyPatch, tmp_path: Path) -> None:
    key = Fernet.generate_key().decode()
    settings = {
        "DATABASE_URL": f"sqlite:///{(tmp_path / 'netra.db').as_posix()}" if database == "sqlite" else database,
        "NETRA_STORAGE_KEY": key,
        "NETRA_STORAGE_DIR": str(tmp_path / "files"),
    }
    for name, value in settings.items():
        monkeypatch.setenv(name, value)
    migrate = [sys.executable, "-m", "alembic", "upgrade", "head"]
    if database != "sqlite":
        subprocess.run([*migrate[:3], "downgrade", "base"], cwd=BACKEND, env={**os.environ, **settings}, check=False)
    subprocess.run(migrate, cwd=BACKEND, check=True, env={**os.environ, **settings}, capture_output=True)

    with open_app() as app:
        assert app.post("/api/remediations/REM-001/decision", json={"decision": "approved"}).status_code == 200
        before = app.get("/api/state").json()
    with open_app() as app:
        assert app.get("/api/state").json() == before
        assert app.post("/api/scan/analyze", json={}).status_code == 200

    from app.seed import sample_workspace

    secret = sample_workspace()["repositories"][0]["files"][0]["content"].split("awsAccessKeyId: '")[1][:20]
    stored = b"".join(f.read_bytes() for f in tmp_path.rglob("*") if f.is_file())
    assert stored and secret.encode() not in stored


def test_the_vault_needs_the_right_key(tmp_path: Path) -> None:
    name = FileVault(Fernet.generate_key().decode(), tmp_path).put("hello")
    with pytest.raises(StorageError, match="not the one"):
        FileVault(Fernet.generate_key().decode(), tmp_path).get(name)
    with pytest.raises(StorageError, match="new-key"):
        FileVault("", tmp_path)


def test_a_scan_can_run_on_a_celery_worker(monkeypatch: pytest.MonkeyPatch) -> None:
    """Uses a real worker. The queue is in memory unless TEST_REDIS_URL names a Redis server."""
    url = os.environ.get("TEST_REDIS_URL", "")
    monkeypatch.setenv("REDIS_URL", url or "memory://")
    monkeypatch.setenv("NETRA_STORAGE_KEY", Fernet.generate_key().decode())
    celery_app.conf.update(broker_url=url or "memory://", result_backend=url or "cache+memory://")
    with start_worker(celery_app, perform_ping_check=False, pool="solo"), open_app() as app:
        scan = app.post("/api/scan/analyze", json={}).json()["scan"]
    assert (scan["truePositives"], scan["falsePositives"]) == (16, 4)


def test_a_real_git_repository(tmp_path: Path, capsys: pytest.CaptureFixture[str]) -> None:
    key = load_fixture("masking.json")["messages"][3][0].split()[-1]
    repo, who = Repo.init(tmp_path), Actor("Ana", "ana@example.com")
    for content in (f'KEY = "{key}"\n', "KEY = None\n"):
        (tmp_path / "app.py").write_text(content, encoding="utf-8")
        (tmp_path / "a.txt").write_text(f"{len(content)}", encoding="utf-8")
        repo.index.add(["app.py", "a.txt"])
        repo.index.commit("Change", author=who, committer=who)
    repo.close()
    assert cli.main(["scan", str(tmp_path)]) == 1
    shown = capsys.readouterr().out
    assert "app.py:0  Deleted AWS access key" in shown and key not in shown
    assert cli.main(["scan", str(tmp_path), "--fail-on", "critical"]) == 0


def test_code_that_is_only_mentioned_is_not_reported() -> None:
    risky = "eval(req.body.total);"
    files = [
        ("app.js", risky), ("docs.html", f"<code>{risky}</code>"), ("note.js", f"// {risky}"),
        ("vendor/lib.js", risky), ("lib.min.js", risky), ("model.py", "model.eval()"), ("cache.js", "redis.eval(script)"),
    ]  # fmt: skip
    repo = {"name": "r", "branch": "b", "commits": [], "files": [{"path": p, "language": "", "content": c} for p, c in files]}
    assert [f["filePath"] for f in scan_repository(repo)["findings"]] == ["app.js"]


def test_extra_engines(monkeypatch: pytest.MonkeyPatch) -> None:
    code = "import subprocess\nimport sys\nsubprocess.call(sys.argv[1], shell=True)\n"
    repo = {"name": "r", "branch": "b", "commits": []}
    files = [{"path": p, "language": "py", "content": code} for p in ("tools/run.py", "../../escape.py")]
    assert scan_repository({**repo, "files": files})["findings"] == []
    monkeypatch.setenv("NETRA_ENGINES", "bandit, unknown")
    found = scan_repository({**repo, "files": files})["findings"]
    assert {(f["filePath"], f["lineNumber"], f["severity"]) for f in found} >= {("tools/run.py", 3, "high")}
    assert all(f["verificationStatus"] == "needs_review" for f in found)


def test_other_engines_are_read_correctly() -> None:
    gitleaks = '[{"RuleID":"generic-api-key","File":"a.py","StartLine":4,"Secret":"REDACTED"}]'
    assert next(iter(engines._parse_gitleaks(gitleaks))).title == "Possible key: generic api key"
    trufflehog = (
        '{"level":"info"}\n{"SourceMetadata":{"Data":{"Filesystem":{"file":"a.py","line":2}}},"DetectorName":"AWS","Raw":"x"}'
    )
    assert [(h.path, h.line) for h in engines._parse_trufflehog(trufflehog)] == [("a.py", 2)]


def test_only_a_public_demo_opens_without_a_password(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("HOST", "0.0.0.0")
    monkeypatch.delenv("NETRA_PUBLIC", raising=False)
    with pytest.raises(RuntimeError):
        read_host()
    monkeypatch.setenv("NETRA_PUBLIC", "yes")
    assert read_host() == "0.0.0.0"

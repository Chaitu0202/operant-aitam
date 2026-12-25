"""Repositories connected from GitHub, GitLab and Bitbucket. Downloads come from a local folder here."""

import asyncio
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from git import Actor, Repo

from app.agents.focus import focus_on
from app.core.errors import ApiError
from app.integrations.code_hosts import CODE_HOSTS, CodeHost
from app.scanning.git_history import read_repository
from app.services.repositories import check_for_changes

GITHUB, GITLAB = CODE_HOSTS["conn-github"], CODE_HOSTS["conn-gitlab"]


def commit(repo: Repo, text: str) -> None:
    (Path(repo.working_dir) / "app.js").write_text(text, encoding="utf-8")
    repo.index.add(["app.js"])
    repo.index.commit("Change", author=Actor("Ana", "a@example.com"), committer=Actor("Ana", "a@example.com"))


@pytest.fixture
def code(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Repo:
    repo = Repo.init(tmp_path)
    commit(repo, "eval(location.hash);\n")
    monkeypatch.setattr(CodeHost, "download", lambda self, path: read_repository(tmp_path))
    monkeypatch.setattr(CodeHost, "latest_commit", lambda self, path: Repo(tmp_path).head.commit.hexsha)
    return repo


def test_a_repository_is_added_followed_and_removed(client: TestClient, code: Repo) -> None:
    before = client.get("/api/state").json()
    added = client.post("/api/connectors/conn-github/connect", json={"name": "https://github.com/ana/app"})
    assert added.status_code == 201 and added.json()["scan"]["truePositives"] == 1
    repo = added.json()["state"]["repositories"][0]
    assert (repo["name"], repo["provider"], repo["files"][0]["path"]) == ("ana/app", "GitHub", "app.js")
    assert client.post("/api/connectors/conn-github/connect", json={"name": "Ana/app"}).status_code == 409

    everything = client.app.state.workspace.state
    assert {f["repository"] for f in focus_on(everything, "What is wrong in app?")["findings"]} == {"ana/app"}
    assert focus_on(everything, "What is happening?") is everything

    commit(code, "eval(location.hash);\neval(name);\n")
    asyncio.run(check_for_changes(client.app.state.workspace))
    state = client.get("/api/state").json()
    assert len([f for f in state["findings"] if f["repository"] == "ana/app"]) == 2

    after = client.post(f"/api/repositories/{repo['id']}/disconnect").json()["state"]
    assert after["findings"] == before["findings"] and after["repositories"] == before["repositories"]
    sample = before["repositories"][0]["id"]
    assert client.post(f"/api/repositories/{sample}/disconnect").status_code == 400


def test_approving_a_fix_does_not_claim_real_code_changed(client: TestClient, code: Repo) -> None:
    commit(code, 'const q = "SELECT * FROM users WHERE id = \'" + id + "\'";\n')
    state = client.post("/api/connectors/conn-github/connect", json={"name": "ana/app"}).json()["state"]
    finding = next(f for f in state["findings"] if f["repository"] == "ana/app" and f.get("remediationId"))
    url = f"/api/remediations/{finding['remediationId']}/decision"
    state = client.post(url, json={"decision": "approved"}).json()["state"]
    assert next(f for f in state["findings"] if f["id"] == finding["id"])["status"] == "open"


@pytest.mark.parametrize(
    ("host", "text", "path"),
    [
        (GITHUB, " ana/app.git ", "ana/app"),
        (GITHUB, "https://github.com/ana/app/tree/main/src", "ana/app"),
        (GITLAB, "https://gitlab.com/group/team/app/-/tree/main", "group/team/app"),
    ],
)
def test_addresses(host: CodeHost, text: str, path: str) -> None:
    assert host.path_of(text) == path


@pytest.mark.parametrize("text", ["app", "a/b/c", "../../etc", "-u/x", "https://evil.example/a/b", "file:///a/b", "a/b c"])
def test_other_addresses_are_refused(text: str) -> None:
    with pytest.raises(ApiError):
        GITHUB.path_of(text)


def test_a_service_without_a_repository_stays_unconnected(client: TestClient) -> None:
    assert client.post("/api/connectors/conn-gitlab/toggle").status_code == 400

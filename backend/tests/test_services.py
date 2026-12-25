"""Connected services, with made-up answers in the format each service documents. Nothing here uses the internet."""

import json
import subprocess
import time
from collections.abc import Callable
from datetime import UTC, datetime, timedelta
from pathlib import Path
from types import SimpleNamespace
from typing import Any
from unittest.mock import MagicMock

import boto3
import httpx
import pymysql
import pytest
from botocore.exceptions import ClientError
from fastapi.testclient import TestClient

from app.integrations import alerts, clouds
from app.integrations.base import ServiceError
from app.integrations.infrastructure import image_parts
from app.integrations.registry import CHANNELS, SERVICES, refreshed

Web = Callable[[dict[str, Any]], list[httpx.Request]]
OLD = (datetime.now(UTC) - timedelta(days=400)).isoformat()
SOON = (datetime.now(UTC) + timedelta(days=9)).isoformat()


@pytest.fixture
def web(monkeypatch: pytest.MonkeyPatch) -> Web:
    """Answers by the part of the address that matches first. Anything else is "not found"."""

    def use(answers: dict[str, Any]) -> list[httpx.Request]:
        seen: list[httpx.Request] = []

        def handle(_self: Any, request: httpx.Request) -> httpx.Response:
            request.read()
            seen.append(request)
            answer = next((a for part, a in answers.items() if part in str(request.url)), None)
            if isinstance(answer, httpx.Response):
                return answer
            return httpx.Response(404) if answer is None else httpx.Response(200, json=answer)

        monkeypatch.setattr(httpx.HTTPTransport, "handle_request", handle)
        return seen

    return use


def fill_in(monkeypatch: pytest.MonkeyPatch, connector_id: str, **values: str) -> None:
    for name in (SERVICES.get(connector_id) or CHANNELS[connector_id]).settings:
        monkeypatch.setenv(name, values.get(name, "test-value"))


def titles(connector_id: str, targets: list[str] | None = None) -> set[str]:
    service = SERVICES[connector_id]
    return {i["title"] for i in service.check(service.values(), targets or []).issues}


def test_azure(web: Web, monkeypatch: pytest.MonkeyPatch) -> None:
    fill_in(monkeypatch, "conn-azure")
    rule = {
        "access": "Allow", "direction": "Inbound", "sourceAddressPrefix": "*", "destinationPortRange": "22",
    }  # fmt: skip
    answers = {
        "oauth2": {"access_token": "t"},
        "storageAccounts": {"value": [{"name": "a", "properties": {"allowBlobPublicAccess": True}}]},
        "networkSecurityGroups": {"value": [{"name": "n", "properties": {"securityRules": [{"name": "ssh", "properties": rule}]}}]},
        "applications": {"value": [{"displayName": "app", "passwordCredentials": [{"endDateTime": SOON}]}]},
    }
    web(answers)
    found = {"Storage account allows public files", "Remote access open to the internet", "App secret expires within 30 days"}
    assert titles("conn-azure") == found
    web({**answers, "storageAccounts": httpx.Response(403)})
    assert SERVICES["conn-azure"].check(SERVICES["conn-azure"].values(), []).skipped == ["storage accounts"]


def test_google_cloud(web: Web, monkeypatch: pytest.MonkeyPatch) -> None:
    fill_in(monkeypatch, "conn-gcp")
    login = SimpleNamespace(refresh=lambda _request: None, project_id="p", token="t")
    monkeypatch.setattr(clouds.service_account.Credentials, "from_service_account_file", lambda *_a, **_k: login)
    web(
        {
            "/iam.googleapis.com/v1/projects/p/serviceAccounts/x/keys": {"keys": [{"validAfterTime": OLD}]},
            "/serviceAccounts": {"accounts": [{"name": "projects/p/serviceAccounts/x", "email": "x@p"}]},
            "/b/open/iam": {"bindings": [{"members": ["allUsers"]}]},
            "/storage/v1/b": {"items": [{"name": "open"}]},
        }
    )
    assert titles("conn-gcp") == {"Public storage bucket", "Old service account key"}


def test_aws(monkeypatch: pytest.MonkeyPatch) -> None:
    fill_in(monkeypatch, "conn-aws")

    def refuse(**_: Any) -> None:
        raise ClientError({"Error": {"Code": "AccessDenied"}}, "x")

    old = datetime.now(UTC) - timedelta(days=400)
    calls = {
        "get_caller_identity": lambda: {"Account": "1"},
        "get_account_summary": lambda: {"SummaryMap": {"AccountMFAEnabled": 0}},
        "get_paginator": lambda _n: SimpleNamespace(paginate=lambda: [{"Users": [{"UserName": "u"}]}]),
        "list_access_keys": lambda **_: {"AccessKeyMetadata": [{"Status": "Active", "CreateDate": old}]},
        "get_public_access_block": refuse,
        "list_buckets": lambda: {"Buckets": [{"Name": "b"}]},
        "get_bucket_policy_status": lambda **_: {"PolicyStatus": {"IsPublic": True}},
        "get_bucket_acl": refuse,
    }
    monkeypatch.setattr(boto3, "Session", lambda **_: SimpleNamespace(client=lambda *_a, **_k: SimpleNamespace(**calls)))
    assert titles("conn-aws") == {
        "Root user has no second sign-in step", "Old access key still active", "Public storage bucket",
    }  # fmt: skip


def test_mysql(monkeypatch: pytest.MonkeyPatch) -> None:
    fill_in(monkeypatch, "conn-mysql", MYSQL_CHECK_URL="mysql://me:p%40ss@db.example:3307/x")

    rows = [("app", "%", 1), ("root", "%", 0), ("ok", "localhost", 0)]
    database = MagicMock()
    database.cursor.return_value.__enter__.return_value = SimpleNamespace(
        execute=lambda _query: None, fetchone=lambda: (0,), fetchall=lambda: rows
    )
    used: dict[str, Any] = {}
    monkeypatch.setattr(pymysql, "connect", lambda **options: used.update(options) or database)
    assert titles("conn-mysql") == {
        "Database accepts unencrypted connections", "Database user without a password", "Root can sign in from anywhere",
    }  # fmt: skip
    assert (used["host"], used["port"], used["password"]) == ("db.example", 3307, "p@ss")


def test_atlas_and_terraform(web: Web, monkeypatch: pytest.MonkeyPatch) -> None:
    fill_in(monkeypatch, "conn-mongo")
    fill_in(monkeypatch, "conn-terraform")
    variables = [
        {"attributes": {"key": "db_password", "value": "x", "sensitive": False}},
        {"attributes": {"key": "region", "value": "eu", "sensitive": False}},
    ]
    web(
        {
            "accessList": {"results": [{"cidrBlock": "0.0.0.0/0"}]},
            "/clusters": {"results": [{"name": "c", "backupEnabled": False}]},
            "/vars": {"data": variables},
            "/workspaces": {"data": [{"id": "ws-1", "attributes": {"name": "prod"}}]},
        }
    )
    assert titles("conn-mongo") == {"Database reachable from anywhere", "Cluster has no backups"}
    assert titles("conn-terraform") == {"Secret stored as a readable variable"}


def test_kubernetes(monkeypatch: pytest.MonkeyPatch) -> None:
    fill_in(monkeypatch, "conn-k8s")
    box = {"name": "c", "securityContext": {"privileged": True}, "env": [{"name": "API_TOKEN", "value": "x"}]}
    pod = {"hostNetwork": True, "containers": [box]}
    items = [
        {"metadata": {"name": "web", "namespace": "shop"}, "spec": {"template": {"spec": pod}}},
        {"metadata": {"name": "web-1", "ownerReferences": [{}]}, "spec": pod},
    ]
    answer = SimpleNamespace(returncode=0, stdout=json.dumps({"items": items}))
    monkeypatch.setattr(subprocess, "run", lambda *_a, **_k: answer)
    service = SERVICES["conn-k8s"]
    report = service.check(service.values(), [])
    assert report.checked == 1 and {i["title"] for i in report.issues} == {
        "Container shares the server's network or processes", "Container runs privileged", "Secret stored as plain text",
    }  # fmt: skip


@pytest.mark.parametrize(
    ("text", "parts"),
    [
        ("node:20", ("docker.io", "library/node", "20")),
        ("ana/app", ("docker.io", "ana/app", "latest")),
        ("ghcr.io/ana/app:1.0", ("ghcr.io", "ana/app", "1.0")),
    ],
)
def test_image_names(text: str, parts: tuple[str, str, str]) -> None:
    assert image_parts(text) == parts


@pytest.mark.parametrize("text", ["127.0.0.1:5000/app", "internal.example/app", "a/../../b", "node:20?x", "", "A B"])
def test_other_image_names_are_refused(text: str) -> None:
    with pytest.raises(ServiceError):
        image_parts(text)


def test_an_image_is_added_checked_and_removed(client: TestClient, web: Web) -> None:
    login = 'Bearer realm="https://auth.docker.io/token",service="registry.docker.io"'
    key = "AKIA" + "9K4M2PXQ7HVTR3WN"
    image = {"config": {"User": "", "Env": [f"AWS_ACCESS_KEY_ID={key}"]}, "history": []}
    answers: dict[str, Any] = {"auth.docker.io": {"token": "t"}, "/blobs/": image, "/manifests/": httpx.Response(401, headers={"www-authenticate": login})}
    web(answers)
    assert client.post("/api/connectors/conn-docker/connect", json={"name": "ana/app:1"}).status_code == 502
    assert client.get("/api/state").json()["connectors"][12]["status"] == "available"

    answers["/manifests/"] = {"config": {"digest": "sha256:1"}}
    added = client.post("/api/connectors/conn-docker/connect", json={"name": "ana/app:1"})
    assert added.status_code == 201 and key not in added.text
    state = added.json()["state"]
    docker = next(c for c in state["connectors"] if c["id"] == "conn-docker")
    assert (docker["status"], docker["targets"], docker["issues"]) == ("connected", ["ana/app:1"], 2)
    assert client.post("/api/connectors/conn-docker/connect", json={"name": "ana/app:1"}).status_code == 409

    state = client.post("/api/connectors/conn-docker/remove", json={"name": "ana/app:1"}).json()["state"]
    assert not [f for f in state["findings"] if f["repository"] == docker["name"]]


def test_documents(client: TestClient, monkeypatch: pytest.MonkeyPatch, tmp_path: Path) -> None:
    folder = tmp_path / "shared"
    folder.mkdir()
    (folder / "people.txt").write_text("Ana 123-45-6789", encoding="utf-8")
    (folder / "letter.txt").write_text("Kind regards, ana@example.com", encoding="utf-8")
    (folder / "scan.pdf").write_bytes(b"\xff\xfe\x00")
    assert "DOCUMENTS_FOLDER" in client.post("/api/connectors/conn-docs/connect", json={}).json()["error"]
    monkeypatch.setenv("DOCUMENTS_FOLDER", str(folder))
    reply = client.post("/api/connectors/conn-docs/connect", json={})
    state = reply.json()["state"]
    service = state["connectors"][-1]
    assert [f["filePath"] for f in state["findings"] if f["repository"] == "Document storage"] == ["people.txt"]
    assert service["skipped"] and "123-45-6789" not in reply.text

    monkeypatch.setenv("DOCUMENTS_FOLDER", str(tmp_path / "gone"))
    assert "not a folder" in client.post("/api/connectors/conn-docs/check").json()["connector"]["problem"]


@pytest.mark.parametrize(("channel", "variable"), [("conn-slack", "SLACK_WEBHOOK_URL"), ("conn-teams", "TEAMS_WEBHOOK_URL")])
def test_new_serious_issues_are_sent(
    client: TestClient, web: Web, monkeypatch: pytest.MonkeyPatch, channel: str, variable: str
) -> None:
    seen = web({"hooks.example": {}})
    monkeypatch.setenv(variable, "https://hooks.example/secret-part")
    reply = client.post(f"/api/connectors/{channel}/connect", json={})
    assert reply.status_code == 201 and "secret-part" not in reply.text
    key = "AKIA" + "9K4M2PXQ7HVTR3WN"
    files = [{"path": "<!channel>.js", "content": f'const k = "{key}";'}]
    for _ in range(2):  # The second scan adds the same file again under another name.
        assert client.post("/api/scan/analyze", json={"files": files}).status_code == 200
    for _ in range(50):
        if len(seen) == 3:
            break
        time.sleep(0.05)
    message = seen[1].content.decode()
    assert len(seen) == 3 and "AWS access key" in message and key not in message
    assert channel != "conn-slack" or "<!channel>" not in message

    assert client.post("/api/scan/analyze", json={}).status_code == 200  # Nothing new in the sample.
    time.sleep(0.2)
    assert len(seen) == 3


def test_email(monkeypatch: pytest.MonkeyPatch) -> None:
    steps: list[str] = []

    class Server:
        def __init__(self, host: str, port: int, **_: Any) -> None:
            steps.append(f"{host}:{port}")

        def __getattr__(self, name: str) -> Any:
            return lambda *_a, **_k: steps.append(name)

        def __enter__(self) -> "Server":
            return self

        def __exit__(self, *_: object) -> None:
            return None

    monkeypatch.setattr(alerts.smtplib, "SMTP", Server)
    fill_in(monkeypatch, "conn-email", SMTP_HOST="mail.example")
    monkeypatch.setenv("SMTP_USER", "me")
    channel = CHANNELS["conn-email"]
    channel.send(channel.values(), "Two\nlines", ["One"])
    assert steps == ["mail.example:587", "starttls", "login", "send_message"]


def test_old_saved_workspaces_get_the_new_list(workspace: dict[str, Any]) -> None:
    workspace["connectors"] = [{"id": "conn-aws", "name": "AWS", "status": "connected", "monitoring": True}]
    workspace["repositories"][0]["source"] = {"connectorId": "conn-github"}
    on = [c["id"] for c in refreshed(workspace)["connectors"] if c["status"] == "connected"]
    assert len(workspace["connectors"]) == 17 and on == ["conn-github"]

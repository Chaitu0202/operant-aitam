"""The n8n workflows are files nobody compiles, so these tests check them."""

import json
import re
from pathlib import Path
from typing import Any

import httpx
import pytest
from fastapi.testclient import TestClient

from app.integrations import alerts
from app.integrations.base import ServiceError

WORKFLOWS = sorted((Path(__file__).parents[2] / "automation" / "n8n" / "workflows").glob("*.json"))


@pytest.fixture(params=WORKFLOWS, ids=lambda p: p.stem)
def workflow(request: pytest.FixtureRequest) -> dict[str, Any]:
    return json.loads(request.param.read_text(encoding="utf-8"))


def test_there_are_workflows() -> None:
    assert len(WORKFLOWS) >= 5


def test_every_node_is_connected(workflow: dict[str, Any]) -> None:
    kinds = {n["name"]: n["type"].split(".")[1] for n in workflow["nodes"]}
    assert len(kinds) == len(workflow["nodes"]) == len({n["id"] for n in workflow["nodes"]})
    reached = {link["node"] for c in workflow["connections"].values() for branch in c["main"] for link in branch}
    assert reached | set(workflow["connections"]) <= set(kinds)
    starts = {name for name, kind in kinds.items() if kind in ("webhook", "scheduleTrigger")}
    assert len(starts) == 1
    assert set(kinds) == reached | starts | {"About"}
    text = json.dumps(workflow)
    assert set(re.findall(r"\\$\\('([^']+)'\\)", text.replace("\\\\", "\\"))) <= set(kinds)


def test_workflows_start_switched_off_and_hold_no_credentials(workflow: dict[str, Any]) -> None:
    assert workflow["active"] is False
    assert not any("credentials" in n for n in workflow["nodes"])
    assert "hooks.slack.com" not in json.dumps(workflow)
    for node in workflow["nodes"]:
        if node["type"].endswith(".webhook"):
            assert node["parameters"]["authentication"] == "headerAuth"


def test_workflows_only_call_addresses_that_exist(workflow: dict[str, Any], client: TestClient) -> None:
    known = client.get("/api/openapi.json").json()["paths"]
    for node in workflow["nodes"]:
        path = re.search(r"NETRA_URL \}\}(/\S+)", node["parameters"].get("url", ""))
        if not path:
            continue
        operator = re.fullmatch(r"/api/operators/([a-z-]+)/run", path[1])
        if operator:
            assert operator[1] in {o["id"] for o in client.get("/api/operators").json()}
        else:
            assert node["parameters"].get("method", "GET").lower() in known[path[1]]


def test_alerts_reach_n8n_with_the_secret(monkeypatch: pytest.MonkeyPatch) -> None:
    calls: list[httpx.Request] = []

    def answer(request: httpx.Request) -> httpx.Response:
        calls.append(request)
        return httpx.Response(202)

    monkeypatch.setattr(alerts, "web", lambda: httpx.Client(transport=httpx.MockTransport(answer)))
    settings = {"N8N_WEBHOOK_URL": "http://n8n:5678/webhook/netra-alert", "N8N_WEBHOOK_SECRET": "s"}
    alerts.send_n8n(settings, "Title", ["Line"])
    assert calls[0].headers["X-Netra-Secret"] == "s"
    assert json.loads(calls[0].content) == {"source": "netra", "title": "Title", "lines": ["Line"]}
    for unsafe in ("http://example.com/hook", "ftp://n8n/hook"):
        with pytest.raises(ServiceError, match="https"):
            alerts.send_n8n({**settings, "N8N_WEBHOOK_URL": unsafe}, "Title", [])

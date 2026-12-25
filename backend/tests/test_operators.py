from typing import Any

import pytest
from fastapi.testclient import TestClient
from test_agents import ScriptedModel

from app.agents.model import ModelError
from app.agents.operators import OPERATORS, run_operator
from app.agents.roster import PROFILES


def test_every_step_uses_a_tool_its_employee_has() -> None:
    for operator in OPERATORS.values():
        assert operator.steps, operator.id
        for step in operator.steps:
            assert step.tool in {t.name for t in PROFILES[step.employee_id].tools}, (operator.id, step)


@pytest.mark.parametrize("operator_id", list(OPERATORS))
async def test_operators_work_without_gemini(operator_id: str, workspace: Any) -> None:
    operator = OPERATORS[operator_id]
    report = await run_operator(operator, workspace)
    assert [s["employeeId"] for s in report["steps"]] == [s.employee_id for s in operator.steps]
    assert report["status"] == "urgent" and report["openIssues"]["critical"] > 0
    assert report["summary"] and report["writtenBy"] == "tools"


async def test_gemini_writes_the_report_but_not_the_status(workspace: Any) -> None:
    model = ScriptedModel(answer=lambda *_: {"summary": "All is well with FND-001.", "nextSteps": ["a", "b", "c", "d"]})
    report = await run_operator(OPERATORS["daily-brief"], workspace, model)
    assert report["status"] == "urgent"
    assert report["writtenBy"] == "scripted" and "FND-" not in report["summary"]
    assert report["nextSteps"] == ["a", "b", "c"]
    assert "Ranked" not in model.seen[0] and "guidance" in model.seen[0]


async def test_a_report_still_arrives_when_gemini_fails(workspace: Any) -> None:
    def fail(*_: Any) -> Any:
        raise ModelError("Gemini is busy right now.")

    report = await run_operator(OPERATORS["release-gate"], workspace, ScriptedModel(answer=fail))
    assert report["problem"] == "Gemini is busy right now." and len(report["steps"]) == 3


async def test_an_empty_workspace_is_clear(workspace: Any) -> None:
    report = await run_operator(OPERATORS["daily-brief"], {**workspace, "findings": [], "remediations": []})
    assert report["status"] == "clear" and report["findingIds"] == []


def test_the_api_runs_and_records_operators(client: TestClient) -> None:
    assert {o["id"] for o in client.get("/api/operators").json()} == set(OPERATORS)
    assert client.post("/api/operators/release-gate/run").json()["status"] == "urgent"
    assert client.get("/api/state").json()["auditLogs"][0]["action"] == "Operator Run"
    assert client.post("/api/operators/unknown/run").status_code == 404

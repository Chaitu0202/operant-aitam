import json
from collections.abc import AsyncGenerator, Callable
from typing import Any

import pytest
from conftest import load_fixture
from google.adk.models import BaseLlm, LlmCapabilities, LlmRequest, LlmResponse
from google.genai import types
from google.genai.errors import APIError
from pydantic import Field

from app.agents import model as model_module
from app.agents.colleague import speak_as
from app.agents.factory import draft_employee
from app.agents.model import FastestGemini, ModelError, explain
from app.agents.roster import PROFILES, member
from app.agents.team import ask_team
from app.agents.text import with_names
from app.agents.tools import TOOLS
from app.agents.tools.base import using_workspace
from app.scanning.masking import mask_file_text


class ScriptedModel(BaseLlm):
    """Stands in for Gemini. Answers each step from a function and remembers what it was sent."""

    model: str = "scripted"
    answer: Callable[[str, Any], Any]
    seen: list[str] = Field(default_factory=list)

    @property
    def capabilities(self) -> LlmCapabilities:
        return LlmCapabilities(output_schema_and_tools=True)

    async def generate_content_async(
        self, llm_request: LlmRequest, stream: bool = False
    ) -> AsyncGenerator[LlmResponse, None]:
        self.seen.append(str(llm_request.contents))
        reply = self.answer(str(llm_request.config.system_instruction), llm_request)
        if isinstance(reply, types.Part):
            part = reply
        else:
            part = types.Part(text=reply if isinstance(reply, str) else json.dumps(reply))
        yield LlmResponse(content=types.Content(role="model", parts=[part]), custom_metadata={"model": "scripted"})


def team_model(assignments: list[dict[str, Any]], reply: str = "", **answer: Any) -> ScriptedModel:
    final = {"answer": "Fix FND-001 first.", "nextSteps": [], "results": [], "reviewFixes": False, **answer}
    return ScriptedModel(
        answer=lambda instruction, _request: (
            {"reply": reply, "assignments": assignments} if "Decide who should look" in instruction else final
        )
    )


def ask_for(employee: str, tool: str = "", **given: str) -> dict[str, Any]:
    return {"employeeId": employee, "tool": tool, "reason": "Please check EMP-02.", "input": given}


def test_every_employee_has_an_agent_with_real_tools(workspace: Any) -> None:
    assert set(PROFILES) == {e["id"] for e in workspace["employees"]}
    assert len({p.instructions for p in PROFILES.values()}) == len(PROFILES)
    for employee in workspace["employees"]:
        person = member(employee)
        assert person.handles and person.tools
        assert employee["tools"] == [t.name for t in person.tools], person.name


async def test_the_team_answers_a_question(workspace: Any) -> None:
    model = team_model(
        [ask_for("EMP-08", "list_findings"), ask_for("EMP-06", "git_history")],
        results=[{"employeeId": "EMP-08", "result": "REM-001 is waiting."}], reviewFixes=True,
    )  # fmt: skip
    team = await ask_team(workspace, "What first?", model)
    assert [s["employeeId"] for s in team["steps"]] == ["EMP-08", "EMP-06"]
    assert "FND-" not in team["answer"] and "REM-" not in team["steps"][0]["result"]
    assert team["steps"][1]["result"].startswith("9 commits checked")
    assert team["suggestedFixId"] == "REM-001"
    assert team["model"] == "scripted"
    assert len(team["handoffs"]) == 4 and "Guhya" in team["handoffs"][0]["message"]


async def test_small_talk_needs_nobody(workspace: Any) -> None:
    model = team_model([], reply="Hello!")
    team = await ask_team(workspace, "hi", model)
    assert team["answer"] == "Hello!" and team["steps"] == []
    assert len(model.seen) == 1


async def test_unknown_people_repeats_and_foreign_tools(workspace: Any) -> None:
    people = ["EMP-99", "EMP-01", "EMP-01", "EMP-02", "EMP-04", "EMP-05", "EMP-06", "EMP-08"]
    team = await ask_team(workspace, "Check", team_model([ask_for(p, "read_audit_log") for p in people]))
    assert [s["employeeId"] for s in team["steps"]] == ["EMP-01", "EMP-02", "EMP-04", "EMP-05", "EMP-06"]
    assert all(s["action"] != "Read the audit log" for s in team["steps"])


async def test_an_employee_on_a_call_can_use_a_tool(workspace: Any) -> None:
    def answer(_instruction: str, request: LlmRequest) -> Any:
        results = [p.function_response for c in request.contents for p in c.parts or [] if p.function_response]
        if results:
            return f"It says {results[0].response['summary']} **Done** FND-001."
        return types.Part(function_call=types.FunctionCall(name="read_file", args={"path": "Dockerfile"}))

    guhya = next(e for e in workspace["employees"] if e["id"] == "EMP-02")
    text = await speak_as(guhya, workspace, [{"who": "you", "text": "Read it"}], ScriptedModel(answer=answer))
    assert "Dockerfile.api" in text and "*" not in text and "FND" not in text


async def test_a_drafted_employee_only_gets_real_tools() -> None:
    draft = {
        "name": "A", "designation": "B", "department": "Remediation", "profile": "P", "responsibilities": ["r"],
        "skills": ["s"], "tools": ["format_disk", "git_history"], "permissions": ["read"], "reportingTo": "EMP-12",
        "schedule": "", "escalationRule": "", "instructions": "",
    }  # fmt: skip
    assert (await draft_employee("Someone", ScriptedModel(answer=lambda *_: draft)))["tools"] == ["git_history"]


async def test_no_tool_and_no_prompt_ever_contains_a_key(workspace: Any) -> None:
    import re

    files = [f for repo in workspace["repositories"] for f in repo["files"]]
    hidden = {
        word
        for f in files
        for word in re.findall(r"[^\s\"'`,;:()<>=]{8,}", f["content"])
        if word not in mask_file_text(f["path"], f["content"])
    }
    assert len(hidden) >= 8
    inputs = [{}, *({"path": f["path"]} for f in files), *({"query": q} for q in ("key", "password", "token"))]
    with using_workspace(workspace):
        output = "\n".join(json.dumps(t.use(i)) for t in TOOLS.values() for i in inputs)
        guesses = [TOOLS["search_code"].use({"query": value})["data"] for value in hidden]
    assert not [value[:4] for value in hidden if value in output]
    assert not any(guesses), "searching for a key must not confirm it"

    model = team_model([ask_for("EMP-01", "read_file", path="billing/config.ts"), ask_for("EMP-02")])
    key = load_fixture("masking.json")["messages"][3][0]
    await ask_team(workspace, f"Is this used? {key}", model)
    sent = "\n".join(model.seen)
    assert "billing/config.ts" in sent
    assert not [value[:4] for value in (*hidden, key.split()[-1]) if value in sent]


def test_tools_accept_odd_input(workspace: Any) -> None:
    with using_workspace(workspace):
        assert TOOLS["list_findings"].use({"severity": "huge", "path": 42, "other": "x"})["data"]
        assert "Dockerfile.api" in TOOLS["read_file"].use({"path": "Dockerfile"})["summary"]
        parts = TOOLS["read_file"].use({"path": "session-handler.ts"})["data"]["parts"]
        assert parts[0] == {"kind": "function", "name": "buildUserQuery", "line": 3}
        before = len(workspace["findings"])
        TOOLS["scan_repository"].use()
        assert len(workspace["findings"]) == before


def test_codes_become_names(workspace: Any) -> None:
    text = with_names("Start with FND-001 (EMP-02). FND-999 too.", workspace)
    assert text == "Start with AWS access key in config.ts. this item too."


def _error(code: int, message: str = "") -> APIError:
    return APIError(code, {"error": {"message": message, "code": code}})


async def _ask_gemini(monkeypatch: pytest.MonkeyPatch, outcomes: dict[str, Any]) -> tuple[str, list[str]]:
    asked: list[str] = []

    async def ask(_self: Any, _key: str, name: str, _request: LlmRequest) -> LlmResponse:
        asked.append(name)
        outcome = outcomes.get(name, _error(404))
        if outcome == "slow":
            import asyncio

            await asyncio.sleep(5)
        if isinstance(outcome, Exception):
            raise outcome
        return LlmResponse(content=types.Content(parts=[types.Part(text=outcome)]))

    monkeypatch.setenv("GEMINI_API_KEY", "test")
    monkeypatch.setattr(model_module, "PATIENCE", 0.05)
    monkeypatch.setattr(FastestGemini, "_ask", ask)
    replies = [r async for r in FastestGemini().generate_content_async(LlmRequest())]
    return replies[0].content.parts[0].text, asked


async def test_the_next_model_helps_when_one_fails_or_is_slow(monkeypatch: pytest.MonkeyPatch) -> None:
    first, second, third, *_ = model_module.MODELS
    text, asked = await _ask_gemini(monkeypatch, {first: "slow", second: _error(503), third: "ok"})
    assert text == "ok" and asked == [first, second, third]


async def test_problems_are_explained_without_the_key(monkeypatch: pytest.MonkeyPatch) -> None:
    with pytest.raises(ModelError, match="did not accept"):
        await _ask_gemini(monkeypatch, {model_module.MODELS[0]: _error(400, "API key not valid")})
    with pytest.raises(ModelError, match="usage limit"):
        await _ask_gemini(monkeypatch, {model_module.MODELS[0]: _error(429)})
    with pytest.raises(ModelError, match="None of the Gemini models"):
        await _ask_gemini(monkeypatch, {})
    assert "too long" in explain(TimeoutError())

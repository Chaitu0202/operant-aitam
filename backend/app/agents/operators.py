"""Operators: repeatable jobs the team does the same way every time, for schedules and automations such as n8n.

    the operator's fixed steps  ->  each specialist runs their tool  ->  Sutradhar writes the report
          (code, no AI)                   (code, no AI)                    (Gemini, when available)

A question in chat is planned by Gemini. An operator is not, so a schedule always checks the same things.
Its status comes from the findings, never from the model, so an automation can safely act on it.
"""

import json
from collections.abc import AsyncGenerator
from dataclasses import dataclass
from typing import Any, Literal, override

from google.adk.agents import BaseAgent, LlmAgent
from google.adk.agents.invocation_context import InvocationContext
from google.adk.events import Event, EventActions
from google.adk.models import BaseLlm
from google.genai import types
from pydantic import BaseModel, Field

from app.agents.model import GEMINI, ModelError, has_gemini
from app.agents.roster import member
from app.agents.runtime import QUICK, run_agent
from app.agents.team import VOICE, Assignment, Specialist
from app.agents.text import with_names
from app.agents.tools.base import using_workspace
from app.agents.tools.findings import open_findings

Json = dict[str, Any]
Status = Literal["clear", "attention", "urgent"]


@dataclass(frozen=True)
class Step:
    employee_id: str
    tool: str
    reason: str


@dataclass(frozen=True)
class Operator:
    id: str
    name: str
    description: str
    #: What the report should concentrate on.
    goal: str
    steps: tuple[Step, ...]


OPERATORS: dict[str, Operator] = {
    operator.id: operator
    for operator in (
        Operator(
            "daily-brief", "Daily security brief", "What is open, what waits for a decision and what is being watched.",
            "Give a calm morning summary: what changed the risk, and the one decision that matters most today.",
            (
                Step("EMP-08", "list_findings", "Rank the open issues."),
                Step("EMP-10", "list_fixes", "List the fixes that wait for a decision."),
                Step("EMP-11", "check_connections", "Say which services are being watched."),
            ),
        ),
        Operator(
            "secret-response", "Exposed key response", "Finds exposed keys, where else they are used and what they reach.",
            "Give an ordered response: which key to replace first, every place it appears, and what it could affect.",
            (
                Step("EMP-02", "find_secrets", "List every exposed key."),
                Step("EMP-07", "find_reused_keys", "Find the other places that use the same key."),
                Step("EMP-06", "git_history", "Check whether deleted keys can still be read."),
                Step("EMP-09", "map_impact", "Say what could be affected."),
            ),
        ),
        Operator(
            "release-gate", "Release gate", "Checks code, containers and keys before a release.",
            "Say plainly whether anything serious is open, and what must be fixed before the release.",
            (
                Step("EMP-02", "find_secrets", "Check for exposed keys."),
                Step("EMP-05", "review_code", "Check for unsafe code."),
                Step("EMP-13", "review_infrastructure", "Check the container and deployment settings."),
            ),
        ),
        Operator(
            "compliance-evidence", "Compliance evidence", "Collects approvals, the audit log and personal data findings.",
            "Summarise the evidence for an auditor. Say where evidence is missing.",
            (
                Step("EMP-16", "read_audit_log", "Collect the recorded actions."),
                Step("EMP-16", "list_fixes", "Collect the approvals."),
                Step("EMP-03", "find_personal_data", "List the files with personal data."),
            ),
        ),
    )
}  # fmt: skip

REPORTER = f"""You coordinate NETRA, an AI security team, and write the report of a scheduled job for the administrator.
Use only the team's results. Do not state an overall status: it is decided separately.
{VOICE}"""


class Report(BaseModel):
    summary: str = Field(description="At most 4 short sentences.")
    nextSteps: list[str] = Field(description="Up to 3 things the administrator should do. May be empty.")


class OperatorFlow(BaseAgent):
    """Runs an operator's steps in order, then has the reporter write them up."""

    steps: list[tuple[Specialist, Assignment]]
    reporter: LlmAgent | None

    @override
    async def _run_async_impl(self, ctx: InvocationContext) -> AsyncGenerator[Event, None]:
        # One event with all runs. A specialist can appear twice, which separate sub-agents could not.
        runs = [specialist.use_tool(assignment) for specialist, assignment in self.steps]
        yield Event(
            author=self.name,
            invocation_id=ctx.invocation_id,
            content=types.Content(role="model", parts=[types.Part(text=_plain(runs))]),
            actions=EventActions(state_delta={"runs": runs}),
        )
        if self.reporter:
            async for event in self.reporter.run_async(ctx):
                yield event


def _plain(runs: list[Json]) -> str:
    return " ".join(f"{run['name']}: {run['summary']}" for run in runs)


def _status(state: Json) -> tuple[Status, dict[str, int]]:
    with using_workspace(state):
        severities = [f["severity"] for f in open_findings()]
    counts = {level: severities.count(level) for level in ("critical", "high", "medium", "low")}
    if counts["critical"]:
        return "urgent", counts
    return ("attention" if any(counts.values()) else "clear"), counts


def _build(operator: Operator, state: Json, model: BaseLlm | None) -> OperatorFlow:
    people = {e["id"]: e for e in state["employees"]}
    steps = [
        (
            Specialist(name=step.employee_id.replace("-", "_").lower(), profile=member(people[step.employee_id])),
            Assignment(employeeId=step.employee_id, tool=step.tool, reason=step.reason),
        )
        for step in operator.steps
        if step.employee_id in people
    ]

    def give_results(callback_context: Any, llm_request: Any) -> None:
        kept = ("name", "guidance", "summary", "data")
        results = [{k: run[k] for k in kept} for run in callback_context.state.to_dict()["runs"]]
        data = json.dumps({"job": operator.name, "goal": operator.goal, "team": results}, ensure_ascii=False)
        llm_request.contents = [types.Content(role="user", parts=[types.Part(text=data)])]

    reporter = model and LlmAgent(
        name="reporter", model=model, instruction=lambda _ctx: REPORTER, output_schema=Report, output_key="report",
        generate_content_config=QUICK, before_model_callback=give_results,
    )  # fmt: skip
    return OperatorFlow(
        name="operator_flow", steps=steps, reporter=reporter, sub_agents=[reporter] if reporter else []
    )


async def run_operator(operator: Operator, state: Json, model: BaseLlm | None = None) -> Json:
    """The report. Without Gemini it still arrives, in the tools' own words, so a schedule never goes silent."""
    chosen = model or (GEMINI if has_gemini() else None)
    problem = None
    try:
        outcome = await run_agent(_build(operator, state, chosen), operator.name, state)
    except ModelError as error:
        problem = str(error)
        outcome = await run_agent(_build(operator, state, None), operator.name, state)

    runs = outcome.state["runs"]
    written = Report.model_validate(outcome.state["report"]) if "report" in outcome.state else None
    status, counts = _status(state)
    return {
        "operator": operator.id,
        "name": operator.name,
        "status": status,
        "openIssues": counts,
        "summary": with_names(written.summary if written else _plain(runs), state),
        "nextSteps": [with_names(step, state) for step in written.nextSteps[:3]] if written else [],
        "steps": [
            {"employeeId": r["employeeId"], "name": r["name"], "action": r["label"], "result": r["summary"]} for r in runs
        ],
        "findingIds": list(dict.fromkeys(i for r in runs for i in r["findingIds"])),
        "writtenBy": outcome.model or "tools",
        **({"problem": problem} if problem else {}),
    }

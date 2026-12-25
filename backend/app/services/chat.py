"""Answers questions with the whole team and records how they got there."""

from typing import Any

from app.agents.focus import focus_on
from app.agents.model import ModelError
from app.agents.roster import COORDINATOR_ID
from app.agents.team import ask_team
from app.core.clock import clock_day, clock_time, millis
from app.core.errors import ApiError
from app.scanning.masking import mask_message
from app.services.workspace import Workspace

Json = dict[str, Any]


def _say(workspace: Workspace, role: str, suffix: str, content: str, **details: Any) -> None:
    workspace.state["commandHistory"].append(
        {
            "id": f"cmd-{millis()}-{suffix}",
            "role": role,
            "content": content,
            "timestamp": clock_time(),
            **{k: v for k, v in details.items() if v is not None},
        }
    )


def _show_who_is_working(workspace: Workspace, steps: list[Json]) -> None:
    """Moves people in the 3D office. Those from the previous task go back to their desks."""
    by_person = {s["employeeId"]: s for s in steps}
    for employee in workspace.state["employees"]:
        if step := by_person.get(employee["id"]):
            employee.update(
                status="awaiting_approval" if employee["id"] == "EMP-10" else "collaborating",
                lastActiveAt="Just now", currentTask=step["action"], currentActivity=step["result"],
            )  # fmt: skip
        elif employee["status"] == "collaborating" and employee["id"] != COORDINATOR_ID:
            employee["status"] = "online"


def _duration(ms: float) -> str:
    return "<1 ms" if ms < 1 else f"{round(ms)} ms"


async def ask(workspace: Workspace, text: str) -> Json | None:
    """Returns the new investigation, or None when a simple reply was enough."""
    # A secret pasted into chat is hidden before it is stored, shown or sent to Gemini.
    command = mask_message(text.strip())
    asked_at = clock_time()
    _say(workspace, "user", "u", command)
    try:
        team = await ask_team(focus_on(workspace.state, command), command)
    except ModelError as problem:
        _say(workspace, "error", "e", str(problem))
        raise ApiError(503, str(problem)) from None

    if not team["steps"]:
        _say(
            workspace, "netra", "a", team["answer"],
            recommendations=team["nextSteps"], sourceModel=team["model"],
        )  # fmt: skip
        return None

    _show_who_is_working(workspace, team["steps"])
    investigation = _open_investigation(workspace, command, asked_at, team)
    people = investigation["activeEmployeeIds"]
    fix = workspace.find("remediations", team["suggestedFixId"])
    _say(
        workspace, "netra", "a", team["answer"],
        investigationId=investigation["id"],
        delegatedEmployeeIds=people,
        referencedFindingIds=team["findingIds"],
        recommendations=team["nextSteps"],
        approvalPrompt={"remediationId": fix["id"], "title": fix["title"]} if fix else None,
        steps=investigation["steps"],
        handoffs=[
            {"from": m["fromEmployeeId"], "to": m["toEmployeeId"], "note": f"{m['subject']}: {m['message']}"}
            for m in investigation["messages"]
        ],
        sourceModel=team["model"],
    )  # fmt: skip
    helped = f"{len(people)} team {'member' if len(people) == 1 else 'members'} helped."
    workspace.audit_admin(
        "Question answered in chat", investigation["id"], "allowed", f"{helped} Key values stayed hidden."
    )
    return investigation


def _open_investigation(workspace: Workspace, command: str, asked_at: str, team: Json) -> Json:
    state = workspace.state
    investigation_id = f"INV-{clock_day()[:4]}-{len(state['investigations']) + 41:03d}"
    investigation = {
        "id": investigation_id,
        "title": f"{command[:65]}…" if len(command) > 68 else command,
        "command": command,
        "repository": state["repositories"][0]["name"] if state["repositories"] else "connected-repository",
        "status": "awaiting_approval" if team["suggestedFixId"] else "completed",
        "startedAt": f"{clock_day()} {asked_at}",
        "executiveSummary": team["answer"],
        "steps": [
            {
                "id": f"{investigation_id}-st-{n}",
                "order": n,
                "employeeId": s["employeeId"],
                "action": s["action"],
                "status": "completed",
                "durationLabel": _duration(s["ms"]),
                "outputSummary": s["result"],
            }
            for n, s in enumerate(team["steps"], start=1)
        ],
        "messages": [
            {
                **h,
                "id": f"{investigation_id}-msg-{n}",
                "investigationId": investigation_id,
                "timestamp": asked_at,
                "status": "completed",
            }
            for n, h in enumerate(team["handoffs"], start=1)
        ],
        "findingIds": team["findingIds"],
        "activeEmployeeIds": [s["employeeId"] for s in team["steps"]],
    }
    state["investigations"].insert(0, investigation)
    state["activeInvestigationId"] = investigation_id
    return investigation

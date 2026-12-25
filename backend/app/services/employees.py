"""Creating AI employees and giving them tasks."""

import math
import re
from typing import Any

from app.agents.colleague import work_on_task
from app.agents.factory import draft_employee
from app.agents.focus import focus_on
from app.agents.model import ModelError
from app.api.schemas import EmployeeRequest, TaskRequest
from app.core.clock import clock_time, millis
from app.services.workspace import Workspace

Json = dict[str, Any]
_TOO_POWERFUL = re.compile(r"admin|\*|root", re.IGNORECASE)
_DESTRUCTIVE = re.compile(r"admin|\*|root|drop|delete_all", re.IGNORECASE)
#: The office is furnished for this many people. New ones get desks in two extra columns.
FIRST_TEAM = 18


async def draft(description: str) -> Json:
    profile = await draft_employee(description)
    profile["permissions"] = [p for p in profile["permissions"] if not _DESTRUCTIVE.search(p)] or [
        "resource:read", "findings:write", "approval:required",
    ]  # fmt: skip
    return profile


def publish(workspace: Workspace, request: EmployeeRequest) -> Json:
    number = len(workspace.state["employees"]) + 1
    slot = number - 1 - FIRST_TEAM
    left = slot % 2 == 0
    employee = {
        **request.model_dump(exclude_none=True),
        "id": f"EMP-{number:02d}",
        "group": "custom",
        "status": "online",
        "currentTask": "Onboarding into assigned monitoring queue",
        "currentActivity": "Initialized with least-privilege permissions",
        "permissions": [p for p in request.permissions if not _TOO_POWERFUL.search(p)],
        "deskZone": request.department,
        "deskPosition": [-5.8 if left else 5.8, 0, max(-2.5, 7.4 - slot // 2 * 2.4)],
        "deskRotation": -math.pi / 2 if left else math.pi / 2,
        "seatLabel": f"CX-{max(1, slot + 1):02d}",
        "completedTasks": 0,
        "findingsCount": 0,
        "precisionRate": 100,
        "avgResponseSec": 3,
        "lastActiveAt": "Just now",
        "recentWork": [
            {
                "id": f"w-new-{millis()}",
                "summary": "Published via AI Employee Studio",
                "timestamp": clock_time(),
                "outcome": "verified",
            }
        ],
        "appearance": {
            "skinTone": "#CFA382",
            "hairColor": "#231D1A",
            "hairStyle": "parted",
            "jacketColor": "#2D1B3D",
            "shirtColor": "#F3F1ED",
            "trouserColor": "#1E1D24",
            "accentColor": "#B8E635",
            "gender": "female" if number % 2 == 0 else "male",
            "heightScale": 0.98,
        },
    }
    workspace.state["employees"].append(employee)
    workspace.audit_admin(
        "AI Employee Published",
        f"{employee['id']} · {employee['name']}",
        "approved",
        f"Created {employee['designation']} in {employee['department']} "
        f"with {len(employee['permissions'])} scoped permissions.",
    )
    return employee


async def assign(workspace: Workspace, employee_id: str, request: TaskRequest) -> tuple[Json, str | None]:
    """The employee works on the task and reports back. Returns the employee and any problem."""
    employee = workspace.get("employees", employee_id, "Employee not found.")
    entry = {
        "id": f"w-{millis()}",
        "summary": request.task,
        "timestamp": clock_time(),
        "outcome": "in_progress",
    }
    employee.update(
        currentTask=request.task, currentActivity="Getting started", status=request.status or "working",
        lastActiveAt="Just now",
    )  # fmt: skip
    employee["recentWork"].insert(0, entry)
    workspace.audit_admin("Task Assigned", f"{employee['id']} · {employee['name']}", "allowed", request.task)

    error = None
    try:
        activity, status = await work_on_task(employee, focus_on(workspace.state, request.task), request.task), "online"
        entry["outcome"] = "resolved"
    except ModelError as problem:
        error = str(problem)
        activity, status = f"Not finished. {error}", "idle"
    # A newer task may have started meanwhile, and it keeps the desk.
    if employee["recentWork"][0] is entry:
        employee.update(currentActivity=activity, status=status)
    return employee, error

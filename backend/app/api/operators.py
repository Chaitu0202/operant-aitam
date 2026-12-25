"""Routes for operators: repeatable jobs that schedules and automations can start."""

from typing import Any

from fastapi import APIRouter

from app.agents.operators import OPERATORS, run_operator
from app.api.deps import CurrentWorkspace
from app.core.errors import ApiError

router = APIRouter(prefix="/api/operators", tags=["operators"])
Json = dict[str, Any]


@router.get("")
async def list_operators() -> list[Json]:
    return [
        {"id": o.id, "name": o.name, "description": o.description, "steps": [s.reason for s in o.steps]}
        for o in OPERATORS.values()
    ]


@router.post("/{operator_id}/run")
async def start_operator(workspace: CurrentWorkspace, operator_id: str) -> Json:
    operator = OPERATORS.get(operator_id)
    if not operator:
        raise ApiError(404, "There is no operator with that name.")
    report = await run_operator(operator, workspace.state)
    workspace.audit_admin("Operator Run", operator.name, "allowed", f"Finished with status {report['status']}.")
    await workspace.save()
    return report

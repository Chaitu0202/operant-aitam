"""Routes for the workspace: scans, questions, fixes, people and connected services."""

from typing import Any

from fastapi import APIRouter, Body
from fastapi.responses import JSONResponse

from app.agents.model import ModelError
from app.api.deps import CurrentWorkspace
from app.api.schemas import (
    CommandRequest,
    ConnectRequest,
    DecisionRequest,
    DraftRequest,
    EmployeeRequest,
    ScanRequest,
    TaskRequest,
)  # fmt: skip
from app.core.errors import ApiError
from app.services import chat, connectors, employees, fixes, scans

router = APIRouter(prefix="/api", tags=["workspace"])
Json = dict[str, Any]


@router.get("/state")
async def read_state(workspace: CurrentWorkspace) -> Json:
    return workspace.public()


@router.post("/scan/analyze")
async def analyze_scan(workspace: CurrentWorkspace, request: ScanRequest = Body(ScanRequest())) -> Json:  # noqa: B008
    scan = await scans.analyze(workspace, request)
    await workspace.save()
    return {"scan": scan, "state": workspace.public()}


@router.post("/orchestrate", response_model=None)
async def orchestrate(workspace: CurrentWorkspace, request: CommandRequest) -> Json | JSONResponse:
    try:
        investigation = await chat.ask(workspace, request.command)
    except ApiError as problem:
        # The chat shows the problem too, so it needs the updated state.
        await workspace.save()
        return JSONResponse({"error": problem.message, "state": workspace.public()}, problem.status)
    await workspace.save()
    reply = {"state": workspace.public()}
    return {"investigation": investigation, **reply} if investigation else reply


@router.post("/remediations/{fix_id}/decision")
async def decide_fix(workspace: CurrentWorkspace, fix_id: str, request: DecisionRequest) -> Json:
    fix = fixes.decide(workspace, fix_id, request)
    await workspace.save()
    return {"remediation": fix, "state": workspace.public()}


@router.post("/studio/generate-agent")
async def draft_employee(request: DraftRequest) -> Json:
    try:
        return {"draft": await employees.draft(request.description)}
    except ModelError as problem:
        raise ApiError(503, str(problem)) from None


@router.post("/employees", status_code=201)
async def publish_employee(workspace: CurrentWorkspace, request: EmployeeRequest) -> Json:
    employee = employees.publish(workspace, request)
    await workspace.save()
    return {"employee": employee, "state": workspace.public()}


@router.post("/employees/{employee_id}/assign")
async def assign_task(workspace: CurrentWorkspace, employee_id: str, request: TaskRequest) -> Json:
    employee, error = await employees.assign(workspace, employee_id, request)
    await workspace.save()
    reply = {"employee": employee, "state": workspace.public()}
    return {**reply, "error": error} if error else reply


@router.post("/connectors/{connector_id}/toggle")
async def toggle_connector(workspace: CurrentWorkspace, connector_id: str) -> Json:
    service = connectors.toggle(workspace, connector_id)
    await workspace.save()
    return {"connector": service, "state": workspace.public()}


@router.post("/connectors/{connector_id}/connect", status_code=201)
async def connect_service(workspace: CurrentWorkspace, connector_id: str, request: ConnectRequest) -> Json:
    scan = await connectors.connect(workspace, connector_id, request.name)
    await workspace.save()
    return {"scan": scan, "state": workspace.public()}


@router.post("/connectors/{connector_id}/check")
async def check_service(workspace: CurrentWorkspace, connector_id: str) -> Json:
    service = await connectors.check(workspace, connector_id)
    await workspace.save()
    return {"connector": service, "state": workspace.public()}


@router.post("/connectors/{connector_id}/remove")
async def remove_service(workspace: CurrentWorkspace, connector_id: str, request: ConnectRequest) -> Json:
    await connectors.remove(workspace, connector_id, request.name)
    await workspace.save()
    return {"state": workspace.public()}


@router.post("/repositories/{repository_id}/disconnect")
async def disconnect_repository(workspace: CurrentWorkspace, repository_id: str) -> Json:
    connectors.disconnect_repository(workspace, repository_id)
    await workspace.save()
    return {"state": workspace.public()}

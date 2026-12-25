"""The Integrations page: connecting, checking, pausing and removing services."""

import logging
from typing import Any

from starlette.concurrency import run_in_threadpool

from app.core.clock import iso
from app.core.errors import ApiError
from app.integrations.base import Service, ServiceError, age_in_minutes
from app.integrations.code_hosts import CODE_HOSTS
from app.integrations.registry import CHANNELS, SERVICES
from app.services.repositories import connected, forget, forget_findings, record_scan, sync
from app.services.workspace import Workspace
from app.worker import dispatch

Json = dict[str, Any]
logger = logging.getLogger(__name__)
CHECK_EVERY_MINUTES = 60
MAX_NAMES = 20
NOT_FOUND = "Connector not found."


def toggle(workspace: Workspace, connector_id: str) -> Json:
    """Pauses or resumes a connected service."""
    service = workspace.get("connectors", connector_id, NOT_FOUND)
    if service["status"] != "connected":
        raise ApiError(400, f"Connect {service['name']} first.")
    service["monitoring"] = not service["monitoring"]
    action = "Resumed" if service["monitoring"] else "Paused"
    workspace.audit_admin(f"Service {action}", service["name"], "allowed", f"{action} by an administrator.")
    return service


async def connect(workspace: Workspace, connector_id: str, name: str) -> Json | None:
    """Connects a service by using it once, so "connected" always means that it works. Returns the scan, if any."""
    service = workspace.get("connectors", connector_id, NOT_FOUND)
    scan = None
    if host := CODE_HOSTS.get(connector_id):
        name = host.path_of(name)
        scan = await sync(workspace, connector_id, name)
        service["dataSources"] = _repositories(workspace, connector_id)
    elif source := SERVICES.get(connector_id):
        targets = list(service["targets"])
        if source.target:
            name = name.strip()
            if not name:
                raise ApiError(400, f"Write which one to check, as {source.target}.")
            if name in targets:
                raise ApiError(409, f"{name} is already added.")
            if len(targets) >= MAX_NAMES:
                raise ApiError(400, f"NETRA checks up to {MAX_NAMES} of these.")
            # Alone first, so that a wrong name is refused instead of skipped.
            await _use(source, [name])
            targets.append(name)
        scan = await _check(workspace, service, source, targets)
    else:
        await _send(connector_id, "NETRA is connected", ["New critical and high issues will be reported here."])
        service.update(dataSources="Test message sent", checkedAt=iso())
    service.update(status="connected", monitoring=True)
    service.pop("problem", None)
    workspace.audit_admin("Service Connected", name or service["name"], "allowed", "Checked with a real connection.")
    return scan


async def check(workspace: Workspace, connector_id: str) -> Json:
    """Checks a connected service again, or sends another test message."""
    service = workspace.get("connectors", connector_id, NOT_FOUND)
    if service["status"] != "connected" or connector_id in CODE_HOSTS:
        raise ApiError(400, f"Connect {service['name']} first.")
    try:
        if source := SERVICES.get(connector_id):
            await _check(workspace, service, source, service["targets"], again=True)
        else:
            await _send(connector_id, "Test message from NETRA", ["Alerts are working."])
            service["checkedAt"] = iso()
        service.pop("problem", None)
    except ApiError as problem:
        service["problem"] = problem.message
    return service


async def remove(workspace: Workspace, connector_id: str, name: str) -> None:
    """Disconnects a service, or only one of the names it checks."""
    service = workspace.get("connectors", connector_id, NOT_FOUND)
    source = SERVICES.get(connector_id)
    left = [t for t in service["targets"] if t != name] if name else []
    if source and left:
        await _check(workspace, service, source, left, again=True)
    else:
        forget_findings(workspace, service["name"])
        service.update(status="available", monitoring=False, targets=[], dataSources="Not connected")
        for detail in ("checkedAt", "problem", "skipped", "issues"):
            service.pop(detail, None)
    workspace.audit_admin("Service Removed", name or service["name"], "allowed", "Its issues were removed too.")


def disconnect_repository(workspace: Workspace, repository_id: str) -> None:
    repo = workspace.get("repositories", repository_id, "Repository not found.")
    if "source" not in repo:
        raise ApiError(400, "Only connected repositories can be removed.")
    forget(workspace, repo)
    service = workspace.get("connectors", repo["source"]["connectorId"], NOT_FOUND)
    service["dataSources"] = _repositories(workspace, service["id"])
    if not connected(workspace, service["id"]):
        service.update(status="available", monitoring=False)
    workspace.audit_admin("Repository Removed", repo["source"]["path"], "allowed", "Its issues were removed too.")


async def check_due_services(workspace: Workspace) -> None:
    """Checks every watched service that was last checked more than an hour ago."""
    for connector_id in SERVICES:
        service = workspace.find("connectors", connector_id)
        if not service or not service["monitoring"]:
            continue
        if age_in_minutes(service["triedAt"]) >= CHECK_EVERY_MINUTES:
            await check(workspace, connector_id)
            await workspace.save()


async def send_alerts(workspace: Workspace, name: str, findings: list[Json]) -> None:
    """Tells every connected channel about new serious issues. Key values are never included."""
    serious = [f for f in findings if f["severity"] in ("critical", "high")]
    if not serious:
        return
    serious.sort(key=lambda f: f["severity"])
    lines = [f"{f['severity'].capitalize()}: {f['title']} ({f['filePath']})" for f in serious[:10]]
    if len(serious) > 10:
        lines.append(f"And {len(serious) - 10} more. Open NETRA to see them.")
    title = f"NETRA found {len(serious)} new serious {'issue' if len(serious) == 1 else 'issues'} in {name}"
    for connector_id in CHANNELS:
        channel = workspace.find("connectors", connector_id)
        if channel and channel["monitoring"]:
            try:
                await _send(connector_id, title, lines)
                channel.update(checkedAt=iso(), dataSources="Alert sent")
                channel.pop("problem", None)
            except ApiError as problem:
                channel["problem"] = problem.message
    await workspace.save()


def _repositories(workspace: Workspace, connector_id: str) -> str:
    return ", ".join(r["source"]["path"] for r in connected(workspace, connector_id)) or "Not connected"


def _require(names: list[str]) -> None:
    if names:
        raise ApiError(400, f"Add {', '.join(names)} to the .env file first.")


async def _send(connector_id: str, title: str, lines: list[str]) -> None:
    channel = CHANNELS[connector_id]
    _require(channel.missing())
    try:
        await run_in_threadpool(channel.send, channel.values(), title, lines)
    except ServiceError as problem:
        raise ApiError(502, str(problem)) from None


async def _use(source: Service, targets: list[str]) -> Any:
    _require(source.missing())
    try:
        return await run_in_threadpool(source.check, source.values(), targets)
    except ServiceError as problem:
        raise ApiError(502, str(problem)) from None
    except Exception as problem:
        # The text of an unexpected error could contain an address or a key, so only its kind is logged.
        logger.error("%s could not be checked: %s", source.name, type(problem).__name__)
        raise ApiError(502, f"{source.name} sent an answer NETRA does not understand.") from None


async def _check(
    workspace: Workspace, service: Json, source: Service, targets: list[str], *, again: bool = False
) -> Json:
    async with workspace.syncing:
        service["triedAt"] = iso()
        report = await _use(source, targets)
        results = await dispatch.scan(
            {
                "name": source.name, "branch": "", "commits": [], "issues": report.issues, "generalWording": True,
                "documents": report.personal_data,
                "files": [{"path": p, "language": "", "content": text} for p, text in report.texts.items()],
            }
        )  # fmt: skip
        if again and service["status"] != "connected":
            raise ApiError(409, f"{source.name} was removed while it was being checked.")
        results["scannedFiles"] = report.checked
        scan = record_scan(workspace, source.name, results, action="Service checked", things="items")
        service.update(
            targets=targets, dataSources=report.covers, checkedAt=iso(), skipped=report.skipped,
            issues=scan["truePositives"],
        )  # fmt: skip
        return scan

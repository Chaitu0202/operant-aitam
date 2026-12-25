"""Repositories connected from a code host: downloading, scanning and keeping them up to date."""

import asyncio
import re
from typing import Any

from starlette.concurrency import run_in_threadpool

from app.core.clock import iso, millis
from app.core.errors import ApiError
from app.integrations.code_hosts import CODE_HOSTS
from app.scanning.merge import merge_scan
from app.scanning.scanner import split_lines
from app.services.workspace import Workspace
from app.worker import dispatch

Json = dict[str, Any]
SCAN_TEAM = {"EMP-01", "EMP-02", "EMP-04", "EMP-05", "EMP-06", "EMP-07", "EMP-08", "EMP-10", "EMP-12"}
#: Every file is scanned. The app keeps this many to show, starting with those that have issues.
FILES_KEPT, TEXT_KEPT = 200, 1_000_000
_SENSITIVE = re.compile(r"env|config|secret|docker|yaml|sql|csv", re.IGNORECASE)


def unique_name(workspace: Workspace, name: str) -> str:
    """Findings are grouped by repository name, so two repositories must never share one."""
    taken = {r["name"] for r in workspace.state["repositories"]}
    candidate, n = name, 2
    while candidate in taken:
        candidate, n = f"{name} ({n})", n + 1
    return candidate


def as_file(path: str, language: str, content: str) -> Json:
    return {
        "path": path,
        "language": language or path.split(".")[-1] or "text",
        "lines": len(split_lines(content)),
        "content": content,
        "sensitive": bool(_SENSITIVE.search(path)),
    }


def record_scan(
    workspace: Workspace, name: str, results: Json, *, action: str = "Repository scanned", things: str = "files"
) -> Json:
    """Adds results to the workspace, the team's numbers and the audit log, and tells the alert channels."""
    known = {f["id"] for f in workspace.state["findings"]}
    scan = merge_scan(workspace.state, results)
    for employee in workspace.state["employees"]:
        if employee["id"] in SCAN_TEAM:
            employee["completedTasks"] += 1
            employee["lastActiveAt"] = "Just now"
            employee["findingsCount"] = sum(
                f["assignedEmployeeId"] == employee["id"] for f in workspace.state["findings"]
            )
    workspace.audit(
        actor="Sutradhar", actor_type="ai_employee", action=action, target=name, outcome="masked",
        detail=(
            f"Checked {scan['scannedFiles']} {things} and found {scan['truePositives']} issues. "
            f"{scan['falsePositives']} example keys were ignored."
        ),
    )  # fmt: skip
    new = [f for f in scan["findings"] if f["id"] not in known and f["verificationStatus"] != "false_positive"]
    sending = asyncio.create_task(workspace.alert(name, new))
    workspace.sending.add(sending)
    sending.add_done_callback(workspace.sending.discard)
    return scan


def _kept(files: list[Json], findings: list[Json]) -> list[Json]:
    with_issues = {f["filePath"] for f in findings}
    kept, size = [], 0
    for file in sorted(files, key=lambda f: (f["path"] not in with_issues, f["path"].lower())):
        if len(kept) < FILES_KEPT and size + len(file["content"]) <= TEXT_KEPT:
            kept.append(as_file(file["path"], file["language"], file["content"]))
            size += len(file["content"])
    return kept


def connected(workspace: Workspace, connector_id: str) -> list[Json]:
    return [
        r for r in workspace.state["repositories"] if r.get("source", {}).get("connectorId") == connector_id
    ]


async def sync(workspace: Workspace, connector_id: str, path: str, repo: Json | None = None) -> Json:
    """Downloads the latest code and scans it. Without `repo`, the repository is added."""
    host = CODE_HOSTS[connector_id]
    async with workspace.syncing:
        present = {r["source"]["path"].lower() for r in connected(workspace, connector_id)}
        if repo is None and path.lower() in present:
            raise ApiError(409, f"{path} is already connected.")
        fresh = await run_in_threadpool(host.download, path)
        name = repo["name"] if repo else unique_name(workspace, path)
        results = await dispatch.scan({**fresh, "name": name})
        if repo and repo not in workspace.state["repositories"]:
            raise ApiError(409, f"{path} was removed while it was being scanned.")
        now = iso()
        details = {
            "name": name,
            "provider": host.name,
            "branch": fresh["branch"],
            "defaultVisibility": "Read-only",
            "fileCount": len(fresh["files"]),
            "commitCount": len(fresh["commits"]),
            "lastScanAt": now,
            "monitoringEnabled": True,
            "files": _kept(fresh["files"], results["findings"]),
            "commits": fresh["commits"],
            "source": {
                "connectorId": connector_id, "path": path, "commit": fresh["commit"], "checkedAt": now,
            },
        }  # fmt: skip
        if repo:
            repo.update(details)
        else:
            workspace.state["repositories"].insert(0, {"id": f"repo-{connector_id[5:]}-{millis()}", **details})
        return record_scan(workspace, name, results)


def forget(workspace: Workspace, repo: Json) -> None:
    """Removes a repository with its issues and the fixes nobody has decided on."""
    workspace.state["repositories"].remove(repo)
    forget_findings(workspace, repo["name"])


def forget_findings(workspace: Workspace, name: str) -> None:
    state = workspace.state
    gone = {f["id"] for f in state["findings"] if f["repository"] == name}
    state["findings"] = [f for f in state["findings"] if f["id"] not in gone]
    state["remediations"] = [
        r for r in state["remediations"] if r["findingId"] not in gone or r["status"] != "pending_approval"
    ]


async def check_for_changes(workspace: Workspace) -> None:
    """Scans connected repositories again when they have new commits."""
    for connector_id, host in CODE_HOSTS.items():
        service = workspace.find("connectors", connector_id)
        if not service or not service["monitoring"]:
            continue
        for repo in connected(workspace, connector_id):
            source = repo["source"]
            try:
                latest = await run_in_threadpool(host.latest_commit, source["path"])
                if latest != source["commit"]:
                    await sync(workspace, connector_id, source["path"], repo)
                else:
                    source["checkedAt"] = iso()
                    source.pop("problem", None)
            except ApiError as problem:
                source["problem"] = problem.message
            await workspace.save()

"""Scans a connected repository or uploaded files."""

from typing import Any

from app.api.schemas import ScanRequest, UploadedFile
from app.core.clock import iso, millis
from app.services.repositories import as_file, record_scan, sync, unique_name
from app.services.workspace import Workspace
from app.worker import dispatch

Json = dict[str, Any]


def _add_upload(workspace: Workspace, request: ScanRequest, files: list[UploadedFile]) -> Json:
    repo = {
        "id": f"repo-upload-{millis()}",
        "name": unique_name(workspace, request.customName or "uploaded-workspace"),
        "provider": "ZIP Upload",
        "branch": request.branch if request.branch is not None else "upload",
        "defaultVisibility": "Sandboxed Local Scan",
        "fileCount": len(files),
        "commitCount": 0,
        "lastScanAt": iso(),
        "monitoringEnabled": False,
        "files": [as_file(f.path, f.language, f.content) for f in files],
        "commits": [],
    }
    workspace.state["repositories"].insert(0, repo)
    return repo


async def analyze(workspace: Workspace, request: ScanRequest) -> Json:
    state = workspace.state
    if request.files:
        repo = _add_upload(workspace, request, request.files)
    else:
        repo = workspace.find("repositories", request.repositoryId) or state["repositories"][0]
        if source := repo.get("source"):
            return await sync(workspace, source["connectorId"], source["path"], repo)
        repo["lastScanAt"] = iso()

    return record_scan(workspace, repo["name"], await dispatch.scan(repo))

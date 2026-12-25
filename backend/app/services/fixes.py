"""Approving or rejecting a proposed fix. Only a person can do this."""

from typing import Any

from app.api.schemas import DecisionRequest
from app.core.clock import clock_stamp
from app.services.workspace import Workspace


def _needs_a_person(workspace: Workspace, finding: dict[str, Any]) -> bool:
    """NETRA cannot change a connected repository, so its issues stay open until the code changes."""
    return any(r["name"] == finding["repository"] and "source" in r for r in workspace.state["repositories"])


def decide(workspace: Workspace, fix_id: str, request: DecisionRequest) -> dict[str, Any]:
    fix = workspace.get("remediations", fix_id, "Remediation item not found.")
    approved = request.decision == "approved"
    fix["status"] = "applied" if approved else "rejected"
    fix["decidedBy"] = "Administrator"
    fix["decidedAt"] = clock_stamp()
    fix["decisionNote"] = request.note or ""
    if finding := workspace.find("findings", fix["findingId"]):
        finding["status"] = "resolved" if approved and not _needs_a_person(workspace, finding) else "open"

    waiting = sum(r["status"] == "pending_approval" for r in workspace.state["remediations"])
    if engineer := workspace.find("employees", "EMP-10"):
        engineer["status"] = "awaiting_approval" if waiting else "online"
        engineer["currentTask"] = (
            f"Awaiting approval for {waiting} prepared patch{'' if waiting == 1 else 'es'}"
            if waiting
            else "All staged remediation diffs reviewed"
        )
        engineer["completedTasks"] += approved
    workspace.audit_admin(
        "Remediation Patch Approved" if approved else "Remediation Patch Rejected",
        f"{fix['id']} · {fix['filePath']}",
        "approved" if approved else "rejected",
        fix["decisionNote"] or f"{fix['title']} marked {fix['status']}.",
    )
    return fix

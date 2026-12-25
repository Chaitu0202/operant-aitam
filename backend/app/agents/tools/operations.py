"""Tools that read fixes, connected services, the audit log and the team."""

from typing import Any

from app.agents.text import count
from app.agents.tools.base import agent_tool, result, workspace

Json = dict[str, Any]


def _pick(items: list[Json], **fields: str) -> list[Json]:
    return [{name: item.get(source) for name, source in fields.items()} for item in items]


@agent_tool("Checked the fixes")
def list_fixes() -> Json:
    """Drafted fixes and whether each is waiting, approved or rejected."""
    fixes = workspace()["remediations"]
    waiting = [r for r in fixes if r["status"] == "pending_approval"]
    return result(
        f"{count(len(waiting), 'fix', 'fixes')} waiting for approval, {len(fixes) - len(waiting)} decided.",
        _pick(fixes[:20], id="id", title="title", file="filePath", severity="severity", status="status",
              rationale="rationale"),
        [r["findingId"] for r in waiting],
    )  # fmt: skip


@agent_tool("Checked connected services")
def check_connections() -> Json:
    """Connected services, what they cover and the access each one has."""
    services = workspace()["connectors"]
    on = [c for c in services if c["status"] == "connected"]
    watching = sum(bool(c["monitoring"]) for c in on)
    return result(
        f"{count(len(on), 'service')} connected, {watching} being watched.",
        _pick(services, name="name", status="status", watching="monitoring", covers="dataSources", problem="problem", notChecked="skipped",
              access="permissions"),
    )  # fmt: skip


@agent_tool("Read the audit log")
def read_audit_log() -> Json:
    """Recent actions: who did what, where and when."""
    entries = workspace()["auditLogs"]
    return result(
        f"{count(len(entries), 'entry', 'entries')} in the audit log.",
        _pick(entries[:20], timestamp="timestamp", actor="actor", action="action", target="target",
              outcome="outcome", detail="detail"),
    )  # fmt: skip


@agent_tool("Checked who is doing what")
def team_status() -> Json:
    """Every team member, their role and what they are working on."""
    people = workspace()["employees"]
    return result(
        f"{count(len(people), 'person', 'people')} on the team.",
        _pick(people, name="name", role="designation", status="status", task="currentTask"),
    )

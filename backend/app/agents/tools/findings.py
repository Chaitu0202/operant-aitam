"""Tools that read the scan results."""

from collections import Counter
from typing import Any

from app.agents.text import count
from app.agents.tools.base import agent_tool, result, workspace

Json = dict[str, Any]
SEVERITIES = ["critical", "high", "medium", "low", "info"]


def open_findings() -> list[Json]:
    return [
        f
        for f in workspace()["findings"]
        if f["status"] not in ("resolved", "dismissed") and f["verificationStatus"] != "false_positive"
    ]


def _brief(f: Json) -> Json:
    return {
        "id": f["id"], "title": f["title"], "severity": f["severity"], "repository": f["repository"], "file": f["filePath"],
        "line": f["lineNumber"], "preview": f["maskedPreview"], "why": f["verificationReason"],
        "affects": f["exposureScope"], "fixReady": bool(f.get("remediationId")),
    }  # fmt: skip


def _listed(found: list[Json], summary: str) -> Json:
    ranked = sorted(found, key=lambda f: SEVERITIES.index(f["severity"]))
    return result(summary, [_brief(f) for f in ranked[:20]], [f["id"] for f in found])


@agent_tool("Ranked the open issues")
def list_findings(severity: str = "", path: str = "") -> Json:
    """Open issues, most serious first. Optional: severity (critical, high, medium or low), path (part of a file path or repository name)."""
    if severity not in SEVERITIES:
        severity = ""
    everything = open_findings()
    found = [
        f for f in everything
        if severity in ("", f["severity"]) and path.lower() in f"{f['repository']}/{f['filePath']}".lower()
    ]  # fmt: skip
    if found or not everything:
        return _listed(found, _by_severity(found) if found else "No open issues.")
    # Too narrow a search must not sound like a clean result.
    return _listed(everything, f"Nothing matches that exactly. In total: {_by_severity(everything)}")


def _by_severity(found: list[Json]) -> str:
    levels = Counter(f["severity"] for f in found)
    parts = ", ".join(f"{levels[s]} {s}" for s in SEVERITIES if levels[s])
    return f"{count(len(found), 'open issue')}: {parts}."


@agent_tool("Checked for exposed keys")
def find_secrets() -> Json:
    """Keys, tokens and passwords found in the code. Values are hidden."""
    found = [f for f in open_findings() if f["category"] == "secret"]
    files = len({f["filePath"] for f in found})
    summary = f"{count(len(found), 'exposed key')} in {count(files, 'file')}."
    return _listed(found, summary if found else "No exposed keys are open.")


@agent_tool("Reviewed risky code")
def review_code() -> Json:
    """Unsafe code such as SQL injection, weak hashing or eval."""
    found = [f for f in open_findings() if f["category"] == "code_pattern"]
    return _listed(found, f"{count(len(found), 'code issue')} open.")


@agent_tool("Reviewed containers and deployments")
def review_infrastructure() -> Json:
    """Problems in Docker, Kubernetes and deployment files."""
    places = ("docker", "k8s", "infra/")
    found = [
        f for f in open_findings()
        if f["category"] == "infrastructure" or any(p in f["filePath"].lower() for p in places)
    ]  # fmt: skip
    return _listed(found, f"{count(len(found), 'issue')} in containers and deployments.")


@agent_tool("Checked for personal data")
def find_personal_data() -> Json:
    """Files that contain customer or other personal data."""
    found = [f for f in open_findings() if f["category"] == "sensitive_data"]
    summary = f"{count(len(found), 'file')} with personal data."
    return _listed(found, summary if found else "No personal data found in the code.")


@agent_tool("Separated real keys from examples")
def list_examples() -> Json:
    """Matches that were examples or placeholders, and why they were ignored."""
    examples = [f for f in workspace()["findings"] if f["verificationStatus"] == "false_positive"]
    real = sum(f["category"] == "secret" for f in open_findings())
    return _listed(examples, f"{count(len(examples), 'example')} ignored. {count(real, 'key')} confirmed as real.")


@agent_tool("Looked for reused credentials")
def find_reused_keys() -> Json:
    """The same key or password used in more than one place."""
    found = [f for f in open_findings() if f["correlatedIds"]]
    summary = f"{count(len(found), 'place')} share a key or password with another file."
    return result(
        summary if found else "No key is used twice.",
        [{**_brief(f), "sameAs": f["correlatedIds"]} for f in found],
        [f["id"] for f in found],
    )


@agent_tool("Mapped what could be affected")
def map_impact() -> Json:
    """Which services and data the open issues could affect."""
    issues: Counter[str] = Counter()
    critical: Counter[str] = Counter()
    for f in open_findings():
        issues.update(f["exposureScope"])
        if f["severity"] == "critical":
            critical.update(f["exposureScope"])
    ranked = issues.most_common()
    summary = f"{count(len(ranked), 'area')} affected, most of all {ranked[0][0]}." if ranked else ""
    return result(
        summary or "Nothing is affected right now.",
        [{"area": area, "issues": n, "critical": critical[area]} for area, n in ranked],
    )


@agent_tool("Found where issues cluster")
def find_hotspots() -> Json:
    """Folders with the most issues, where problems are likely to return."""
    folders = Counter(f["filePath"].rpartition("/")[0] or "the top folder" for f in open_findings())
    ranked = folders.most_common()
    return result(
        f"{ranked[0][0]} has the most issues ({ranked[0][1]})." if ranked else "No issues to group.",
        [{"folder": folder, "issues": n} for folder, n in ranked],
    )

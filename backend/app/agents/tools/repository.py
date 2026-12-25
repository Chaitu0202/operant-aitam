"""Tools that read the code and its history. Key values are always hidden."""

from typing import Any

from app.agents.text import count
from app.agents.tools.base import agent_tool, result, workspace
from app.core.clock import iso
from app.scanning.masking import mask_file_text
from app.scanning.merge import merge_scan
from app.scanning.outline import outline
from app.scanning.scanner import scan_repository as run_scan

Json = dict[str, Any]
MAX_LINES = 120


def _all_files() -> list[Json]:
    return [file for repo in workspace()["repositories"] for file in repo["files"]]


def _find_file(path: str) -> Json | None:
    """The exact ending wins, then part of the name: "Dockerfile" finds Dockerfile.api."""
    wanted = path.strip().lower()
    if not wanted:
        return None
    files = _all_files()
    ending = (f for f in files if f["path"].lower().endswith(wanted))
    partial = (f for f in files if wanted in f["path"].lower())
    return next(ending, None) or next(partial, None)


@agent_tool("Ran a fresh scan")
def scan_repository() -> Json:
    """Scans every file again. Use only when a new scan or full investigation is requested."""
    state = workspace()
    if not state["repositories"]:
        return result("No repository is connected.", None)
    repo = state["repositories"][0]
    if "source" in repo:
        found = [f for f in state["findings"] if f["repository"] == repo["name"]]
        real = [f for f in found if f["verificationStatus"] != "false_positive"]
        return result(
            f"{repo['name']} is scanned whenever it changes. The latest scan found {count(len(real), 'issue')}.",
            {"repository": repo["name"], "files": repo["fileCount"], "issues": len(real), "lastScan": repo["lastScanAt"]},
            [f["id"] for f in real if f["severity"] == "critical"],
        )
    scan = merge_scan(state, run_scan(repo))
    repo["lastScanAt"] = iso()
    return result(
        f"{count(scan['scannedFiles'], 'file')} scanned, {count(scan['truePositives'], 'issue')} found.",
        {
            "files": scan["scannedFiles"], "lines": scan["scannedLines"], "issues": scan["truePositives"],
            "ignoredExamples": scan["falsePositives"], "critical": scan["criticalCount"],
            "high": scan["highCount"], "medium": scan["mediumCount"],
        },
        [f["id"] for f in scan["findings"] if f["severity"] == "critical"],
    )  # fmt: skip


@agent_tool("Mapped the repository")
def list_files(path: str = "") -> Json:
    """Files in the repository and which are sensitive. Optional: path."""
    repo = next(iter(workspace()["repositories"]), {"name": None, "branch": None, "files": []})
    files = [f for f in repo["files"] if path.lower() in f["path"].lower()]
    sensitive = sum(bool(f["sensitive"]) for f in files)
    return result(
        f"{count(len(files), 'file')}, {sensitive} of them sensitive.",
        {
            "repository": repo["name"],
            "branch": repo["branch"],
            "files": [{k: f[k] for k in ("path", "lines", "sensitive")} for f in files[:80]],
        },
    )


@agent_tool("Read the file")
def read_file(path: str = "") -> Json:
    """The text of one file, with keys hidden, and its functions and classes. Needs path."""
    file = _find_file(path)
    if not file:
        return result("That file is not in the repository.", None)
    text = mask_file_text(file["path"], file["content"]).split("\n")
    return result(
        f"Read {file['path']}, {count(file['lines'], 'line')}.",
        {
            "path": file["path"],
            "parts": outline(file["path"], file["language"], file["content"]),
            "text": "\n".join(text[:MAX_LINES]),
        },
    )


@agent_tool("Searched the code")
def search_code(query: str = "") -> Json:
    """Lines that contain some text, with keys hidden. Needs query."""
    wanted = query.strip().lower()
    if len(wanted) < 2:
        return result("No search text was given.", [])
    # Searching hidden text means a guess at a key can never be confirmed.
    hits = [
        {"path": f["path"], "line": number, "text": line.strip()}
        for f in _all_files()
        for number, line in enumerate(mask_file_text(f["path"], f["content"]).split("\n"), start=1)
        if wanted in line.lower()
    ]
    return result(f"{count(len(hits), 'match', 'matches')} for “{query.strip()[:40]}”.", hits[:30])


@agent_tool("Checked the git history")
def git_history() -> Json:
    """Recent commits, who made them, and keys that were deleted but can still be read."""
    state = workspace()
    commits = state["repositories"][0]["commits"] if state["repositories"] else []
    exposed = [f for f in state["findings"] if f["category"] == "git_history"]
    deleted = f"{count(len(exposed), 'deleted key')} can still be read." if exposed else "No deleted keys found."
    return result(
        f"{count(len(commits), 'commit')} checked. {deleted}",
        [
            {
                **{k: c[k] for k in ("hash", "author", "date", "message", "filesChanged")},
                "deletedKey": c.get("removedSecretSummary"),
            }
            for c in commits
        ],
        [f["id"] for f in exposed],
    )

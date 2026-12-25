"""Builds the Meridian Commerce sample workspace.

Dates are written as {{scan:60|time}} (seconds into the first scan) or {{ago:2,11,8|minute}}
(days ago, hour, minute) so the sample always looks recent. Key-like values are written as {{key:aws}}
and put together here, so that no file in the project contains something that looks like a real key.
"""

import json
import re
from pathlib import Path
from typing import Any

from app.core import clock
from app.integrations.registry import starting_connectors
from app.scanning.scanner import scan_repository

Json = dict[str, Any]
_FOLDER = Path(__file__).parent

_KEYS = {
    "aws": ("AKIA", "9K4M", "2PXQ", "7HVT", "R3WN"),
    "aws_example": ("AKIA", "IOSF", "ODNN", "7EXA", "MPLE"),
    "stripe": ("sk_", "test_", "4f8K9m2P7qR3vX6z", "N1bC5dE8gH0jL2wQ"),
    "github": ("ghp_", "9aBcDeFgHiJkLmNo", "PqRsTuVwXyZ12345678"),
    "db": ("Pr0d", "Vault", "!2026", "x9Kq"),
    "jwt": ("k9#mP2$", "qL8vX4@", "zR7nT5!", "wB3cF6&yH1"),
}
_FORMATS = {
    "time": clock.clock_time,
    "stamp": clock.clock_stamp,
    "iso": clock.iso,
    "minute": lambda at: at.strftime("%Y-%m-%d %H:%M"),
}


def _fill_in(match: re.Match[str]) -> str:
    if match["key"]:
        return "".join(_KEYS[match["key"]])
    numbers = [int(n) for n in match["numbers"].split(",")]
    moment = clock.scan_moment(*numbers) if match["kind"] == "scan" else clock.days_ago(*numbers)
    return _FORMATS[match["format"]](moment)


def _load(name: str) -> list[Json]:
    text = (_FOLDER / f"{name}.json").read_text(encoding="utf-8")
    pattern = r"\{\{(?:key:(?P<key>\w+)|(?P<kind>scan|ago):(?P<numbers>[-\d,]+)\|(?P<format>\w+))\}\}"
    return json.loads(re.sub(pattern, _fill_in, text))


def _story(scan: Json) -> tuple[list[Json], list[Json]]:
    """The first investigation's steps and messages, with numbers from the real scan."""
    numbers = {
        "files": scan["scannedFiles"], "repo": scan["repositoryName"], "real": scan["truePositives"],
        "keys": sum(f["category"] == "secret" for f in scan["findings"]),
        "examples": scan["falsePositives"], "critical": scan["criticalCount"], "high": scan["highCount"],
        "medium": scan["mediumCount"], "fixes": len(scan["remediations"]),
    }  # fmt: skip
    story = json.loads((_FOLDER / "investigation.json").read_text(encoding="utf-8"))
    investigation = first_investigation_id()
    steps = [
        {**s, "id": f"st-{n:02d}", "order": n, "outputSummary": s["outputSummary"].format(**numbers)}
        for n, s in enumerate(story["steps"], start=1)
    ]
    messages = []
    for n, message in enumerate(story["messages"], start=1):
        at = clock.clock_time(clock.scan_moment(message.pop("second")))
        text = message["message"].format(**numbers)
        messages.append(
            {**message, "id": f"msg-{n:02d}", "investigationId": investigation, "timestamp": at, "message": text}
        )
    return steps, messages


def first_investigation_id() -> str:
    return f"INV-{clock.clock_day()[:4]}-041"


def sample_workspace() -> Json:
    repositories = _load("repositories")
    scan = scan_repository(repositories[0])
    steps, messages = _story(scan)
    investigation = first_investigation_id()
    real, critical, fixes = scan["truePositives"], scan["criticalCount"], scan["remediations"]
    question = "Can you check the whole commerce repo before we cut the 2.4.2 release?"
    began = clock.scan_moment(0)
    answer = {
        "id": "cmd-init-2",
        "role": "netra",
        "content": (
            f"I would hold the release. The team found {real} real issues, and {critical} are critical. "
            "The most urgent are the billing AWS key and database password, which are stored in the code and "
            "used in more than one place. A Slack token deleted last week can also still be read in the git "
            f"history. {len(fixes)} fixes are ready for you to review."
        ),
        "timestamp": clock.clock_time(clock.scan_moment(215)),
        "investigationId": investigation,
        "delegatedEmployeeIds": [f"EMP-{n:02d}" for n in range(1, 13)],
        "referencedFindingIds": [f["id"] for f in scan["findings"] if f["severity"] == "critical"],
        "recommendations": [
            "Approve the billing fixes, then replace the AWS, Stripe and database credentials.",
            "Replace the Slack token from commit 7c04e12.",
            "Remove privileged access from the payments gateway container.",
        ],
        "approvalPrompt": {"remediationId": fixes[0]["id"], "title": fixes[0]["title"]},
        "steps": steps,
        "handoffs": [
            {
                "from": m["fromEmployeeId"],
                "to": m["toEmployeeId"],
                "note": f"{m['subject']}: {m['message']}",
            }
            for m in messages
        ],
    }
    return {
        "employees": _load("employees"),
        "findings": scan["findings"],
        "remediations": fixes,
        "repositories": repositories,
        "connectors": starting_connectors(),
        "auditLogs": _load("audit_logs"),
        "activeInvestigationId": investigation,
        "investigations": [
            {
                "id": investigation,
                "title": "Pre-release check: meridian-commerce-platform",
                "command": question,
                "repository": scan["repositoryName"],
                "status": "awaiting_approval",
                "startedAt": f"{clock.clock_day(began)} {clock.clock_time(began)}",
                "executiveSummary": (
                    f"{real} real issues, {critical} of them critical. The billing AWS key and database "
                    "password are each stored in two places, and a deleted Slack token is still in the git "
                    f"history. {len(fixes)} fixes are waiting for approval."
                ),
                "steps": steps,
                "messages": messages,
                "findingIds": [f["id"] for f in scan["findings"]],
                "activeEmployeeIds": [
                    "EMP-01", "EMP-02", "EMP-04", "EMP-07", "EMP-08", "EMP-10", "EMP-12",
                ],
            }
        ],
        "commandHistory": [
            {"id": "cmd-init-1", "role": "user", "content": question, "timestamp": clock.clock_time(began)},
            answer,
        ],
    }  # fmt: skip

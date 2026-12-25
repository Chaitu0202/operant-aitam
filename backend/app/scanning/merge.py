"""Adds a scan's results to the workspace."""

import json
from collections import Counter
from typing import Any

Json = dict[str, Any]


def _next_number(ids: list[str]) -> int:
    return max((int(i.split("-")[1]) for i in ids if i.split("-")[-1].isdigit()), default=0) + 1


def _keyed(findings: list[Json]) -> list[tuple[str, Json]]:
    """Identifies the same issue across rescans, even when lines above it move."""
    seen: Counter[str] = Counter()
    keyed = []
    for finding in findings:
        base = json.dumps([finding[k] for k in ("repository", "filePath", "title", "maskedPreview")])
        keyed.append((f"{base}#{seen[base]}", finding))
        seen[base] += 1
    return keyed


def merge_scan(state: Json, scan: Json) -> Json:
    """Gives results workspace-wide numbers. Known issues keep their number and any decision made on them."""
    name = scan["repositoryName"]
    old_findings = [f for f in state["findings"] if f["repository"] == name]
    known = dict(_keyed(old_findings))
    old_fixes = {r["id"]: r for r in state["remediations"]}
    next_finding = _next_number(
        [f["id"] for f in state["findings"]] + [r["findingId"] for r in state["remediations"]]
    )
    next_fix = _next_number(list(old_fixes))

    finding_ids: dict[str, str] = {}
    previous: dict[str, Json] = {}
    for key, finding in _keyed(scan["findings"]):
        if old := known.get(key):
            previous[finding["id"]] = old
            finding_ids[finding["id"]] = old["id"]
        else:
            finding_ids[finding["id"]] = f"FND-{next_finding:03d}"
            next_finding += 1

    fix_ids: dict[str, str] = {}
    fixes = []
    for fix in scan["remediations"]:
        old_fix = old_fixes.get(previous.get(fix["findingId"], {}).get("remediationId", ""))
        if old_fix:
            fix_ids[fix["id"]] = old_fix["id"]
        else:
            fix_ids[fix["id"]] = f"REM-{next_fix:03d}"
            next_fix += 1
        if old_fix and old_fix["status"] != "pending_approval":
            fixes.append(old_fix)
        else:
            fixes.append({**fix, "id": fix_ids[fix["id"]], "findingId": finding_ids[fix["findingId"]]})

    findings = []
    for finding in scan["findings"]:
        merged = {
            **finding,
            "id": finding_ids[finding["id"]],
            "correlatedIds": [finding_ids[i] for i in finding["correlatedIds"]],
        }
        if fix_id := fix_ids.get(finding.get("remediationId", "")):
            merged["remediationId"] = fix_id
            old = previous.get(finding["id"])
            decided = old_fixes.get(fix_id, {}).get("status", "pending_approval") != "pending_approval"
            if old and old.get("remediationId") == fix_id and decided:
                merged["status"] = old["status"]
        findings.append(merged)

    # Fixes for this repository are replaced; ones already decided stay as history.
    old_ids = {f["id"] for f in old_findings}
    current = {r["id"] for r in fixes}
    state["remediations"] = fixes + [
        r
        for r in state["remediations"]
        if r["id"] not in current and not (r["findingId"] in old_ids and r["status"] == "pending_approval")
    ]
    state["findings"] = findings + [f for f in state["findings"] if f["repository"] != name]
    return {**scan, "findings": findings, "remediations": fixes}

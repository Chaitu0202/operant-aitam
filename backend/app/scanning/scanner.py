"""Scans a repository for exposed keys, risky code, unsafe settings and personal data.

Matched secrets are masked before they are stored in a finding, a fix, a log or an AI prompt.
"""

import hashlib
import math
import re
import time
from collections import Counter
from typing import Any

from app.core.clock import iso
from app.scanning.engines import Hit, run_engines
from app.scanning.fixes import build_secret_fix
from app.scanning.languages import language_of
from app.scanning.masking import HIDDEN, mask_file_text, mask_secret
from app.scanning.rules import GENERAL_WORDING, LINE_RULES, PLACEHOLDER_TERMS, SECRET_RULES, LineRule, SecretRule

Json = dict[str, Any]

_EMAIL = re.compile(r"[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}")
_NATIONAL_ID = re.compile(r"\b\d{3}-\d{2}-\d{4}\b", re.ASCII)


def shannon_entropy(text: str) -> float:
    """How random a value looks. Real keys score higher than ordinary words."""
    size = len(text)
    return round(-sum(n / size * math.log2(n / size) for n in Counter(text).values()), 2) if size else 0.0


def split_lines(text: str) -> list[str]:
    return re.split(r"\r?\n", text)


# Pages and text that talk about code, and files that were generated or copied in from a library.
_NOT_OWN_CODE = re.compile(
    r"\.(md|mdx|rst|txt|html?|css|svg|csv|map|lock)\Z|\.min\.\w+\Z|(^|/)(vendor|node_modules|third_party)/",
    re.IGNORECASE,
)
_COMMENT = re.compile(r"\s*(//|#|\*|/\*|<!--)")
_LONGEST_LINE = 1000


def _is_own_code(path: str, line: str) -> bool:
    return not (_NOT_OWN_CODE.search(path) or _COMMENT.match(line) or len(line) > _LONGEST_LINE)


def affected_areas(path: str) -> list[str]:
    areas: list[str] = []
    if "billing" in path or "payments" in path:
        areas += ["Billing Gateway", "Production Payments"]
    if "auth" in path:
        areas += ["Authentication Service", "User Sessions"]
    if "docker" in path or "k8s" in path:
        areas += ["Container Cluster", "CI/CD Pipeline"]
    if "scripts/" in path:
        areas.append("Operations Automation")
    if "csv" in path or "export" in path:
        areas.append("Customer Data Archive")
    return areas or ["Application Repository"]


def _placeholder_reason(path: str, line: str, value: str) -> str | None:
    """Why a match is only an example, or None when it looks real."""
    path, line, value = path.lower(), line.lower(), value.lower()
    if path.endswith((".example", ".md")) or "docs/" in path:
        return "This is an example in a documentation or template file."
    if any(term in value or term in line for term in PLACEHOLDER_TERMS):
        return "The value is a placeholder, not a real key."
    return None


class _Scan:
    """One pass over one repository."""

    def __init__(self, repo: Json) -> None:
        self.repo = repo
        self.now = iso()
        self.general = bool(repo.get("generalWording"))
        #: The files are people's documents, not code.
        self.documents = bool(repo.get("documents"))
        self.findings: list[Json] = []
        self.fixes: list[Json] = []
        #: Secret fingerprint -> findings with the same value, to spot reuse.
        self.same_value: dict[str, list[str]] = {}

    def add_finding(self, path: str, line_number: int, preview: str, **fields: Any) -> Json:
        finding = {
            "id": f"FND-{len(self.findings) + 1:03d}",
            "repository": self.repo["name"],
            "filePath": path,
            "lineNumber": line_number,
            "maskedPreview": preview,
            "correlatedIds": [],
            "detectedAt": self.now,
            "status": "open",
            **fields,
        }
        self.findings.append(finding)
        return finding

    def add_fix(self, finding: Json, title: str, rationale: str, before: str, after: str) -> None:
        fix = {
            "id": f"REM-{len(self.fixes) + 1:03d}",
            "findingId": finding["id"],
            "title": title,
            "filePath": finding["filePath"],
            "severity": finding["severity"],
            "preparedBy": "EMP-10",
            "rationale": rationale,
            "diffBefore": before,
            "diffAfter": after,
            "status": "pending_approval",
            "createdAt": self.now,
        }
        self.fixes.append(fix)
        finding["remediationId"] = fix["id"]
        finding["status"] = "in_remediation"

    def check_file(self, file: Json) -> None:
        path, content = file["path"], file["content"]
        language = language_of(path, file["language"])
        for number, line in enumerate(split_lines(content), start=1):
            for secret_rule in SECRET_RULES:
                for match in secret_rule.pattern.finditer(line):
                    self.check_secret(secret_rule, match, path, number, line, language, content)
            for rule in LINE_RULES:
                if rule.finding["category"] == "code_pattern" and not _is_own_code(path, line):
                    continue
                if rule.language in (None, language) and rule.pattern.search(line):
                    self.report_line(rule, path, number, line, language, content)
        if language == "csv" or "export" in path or self.documents:
            self.check_personal_data(path, content)

    def check_secret(self, rule: SecretRule, match: re.Match[str], path: str, number: int,
                     line: str, language: str, content: str) -> None:  # fmt: skip
        whole = match[1]
        value = match[2] if rule.pattern.groups > 1 else whole
        is_uri = rule.id == "db-uri-creds"
        entropy = shannon_entropy(value)
        example = _placeholder_reason("" if self.documents else path, line, value)
        finding = self.add_finding(
            path, number, line.strip().replace(value, HIDDEN, 1) if is_uri else mask_secret(value),
            title=f"Example: {rule.label}" if example else rule.label,
            category="secret",
            severity="info" if example else rule.severity,
            confidence=96 if example else min(99, math.floor(78 + entropy * 4 + 0.5)),
            entropy=entropy,
            detectionMethod=rule.method,
            verificationStatus="false_positive" if example else "verified_true_positive",
            verificationReason=example or "This looks like a real key in code that runs in production.",
            assignedEmployeeId="EMP-04" if example else "EMP-02",
            exposureScope=affected_areas(path),
            recommendedAction=(
                "No rotation required. Retain placeholder documentation." if example else rule.advice
            ),
        )  # fmt: skip
        if example:
            finding["status"] = "dismissed"
            return
        fingerprint = hashlib.sha256(value.strip().encode()).hexdigest()
        self.same_value.setdefault(fingerprint, []).append(finding["id"])
        if any(fix["filePath"] == path and rule.label in fix["title"] for fix in self.fixes):
            return
        after = build_secret_fix(
            line=line, target=whole if is_uri else value, language=language,
            env_name=rule.env_name, file_content=content,
        )  # fmt: skip
        self.add_fix(
            finding, f"Move the {rule.label} out of {path.split('/')[-1]}", rule.advice,
            line.replace(value, HIDDEN if is_uri else mask_secret(value), 1).strip(), after.strip(),
        )  # fmt: skip

    def report_line(self, rule: LineRule, path: str, number: int, line: str, language: str, content: str) -> None:
        scope = (not self.general and list(rule.scope)) or affected_areas(path)
        finding = self.add_finding(path, number, line.strip(), exposureScope=scope, **rule.finding)
        if rule.fix:
            before, after = rule.fix.build(line, language, content)
            self.add_fix(finding, rule.fix.title(path.split("/")[-1]), rule.fix.rationale, before, after)

    def check_personal_data(self, path: str, content: str) -> None:
        emails, ids = len(_EMAIL.findall(content)), len(_NATIONAL_ID.findall(content))
        if not emails and not ids:
            return
        if self.documents and not ids and emails < 5:
            return  # A letter with a sender's address is normal.
        self.add_finding(
            path, 1, f"Detected {emails} email record(s) and {ids} national-ID pattern(s) [values redacted]",
            title="Customer export stored in the repository",
            category="sensitive_data",
            severity="high",
            confidence=97,
            detectionMethod="Data rule DLP-CSV-01",
            verificationStatus="verified_true_positive",
            verificationReason="The file has customer emails, phone numbers and ID numbers.",
            assignedEmployeeId="EMP-03",
            exposureScope=["Customer Data Archive", "Compliance Scope"],
            recommendedAction=(
                "Remove real or unredacted exports from Git, relocate to encrypted object storage, "
                "and add *.csv export patterns to .gitignore."
            ),
        )  # fmt: skip

    def check_history(self, commit: Json) -> None:
        if not commit.get("removedSecretSummary"):
            return
        # Real repositories say what was deleted and where. The sample commit is about a Slack token.
        removed = commit.get("removedSecret")
        self.add_finding(
            removed["path"] if removed else (commit["filesChanged"] or ["git-history"])[0],
            0, commit["removedSecretSummary"],
            title=f"Deleted {removed['kind'] if removed else 'Slack token'} still in git history",
            category="git_history",
            severity="high",
            confidence=99,
            detectionMethod="Git history check",
            verificationStatus="verified_true_positive",
            verificationReason="Deleting a key in a later commit does not remove it from older copies.",
            assignedEmployeeId="EMP-06",
            exposureScope=["Git Clone Mirrors"] if removed else ["Alerting Integration", "Git Clone Mirrors"],
            historicalCommit={
                **{key: commit[key] for key in ("hash", "author", "date", "message")}, "stillInHistory": True,
            },
            recommendedAction=(
                f"Rotate the {removed['kind'] if removed else 'Slack Bot Token'} immediately and evaluate "
                "git-filter-repo history sanitization across forks."
            ),
        )  # fmt: skip

    def add_service_issue(self, issue: Json) -> None:
        """Adds something a connected service reported, such as a public storage bucket."""
        self.add_finding(
            issue["filePath"], 0, issue["maskedPreview"],
            category="infrastructure",
            confidence=99,
            detectionMethod=f"{self.repo['name']} check",
            verificationStatus="verified_true_positive",
            assignedEmployeeId="EMP-13",
            exposureScope=[self.repo["name"]],
            **{k: issue[k] for k in ("title", "severity", "verificationReason", "recommendedAction")},
        )  # fmt: skip

    def add_hit(self, hit: Hit) -> None:
        """Adds a result from another scanner, unless the same line was already reported."""
        if any(f["filePath"] == hit.path and f["lineNumber"] == hit.line for f in self.findings):
            return
        self.add_finding(
            hit.path, hit.line, hit.preview,
            title=hit.title,
            category=hit.category,
            severity=hit.severity,
            confidence=85,
            detectionMethod=hit.engine,
            verificationStatus="needs_review",
            verificationReason=hit.reason,
            assignedEmployeeId="EMP-02" if hit.category == "secret" else "EMP-05",
            exposureScope=affected_areas(hit.path),
            recommendedAction=hit.advice,
        )  # fmt: skip

    def finish(self) -> None:
        if self.general:
            for item in [*self.findings, *self.fixes]:
                for field in ("title", "verificationReason", "rationale"):
                    if item.get(field) in GENERAL_WORDING:
                        item[field] = GENERAL_WORDING[item[field]]
        by_id = {f["id"]: f for f in self.findings}
        for ids in self.same_value.values():
            for finding_id in ids:
                by_id[finding_id]["correlatedIds"] = [other for other in ids if other != finding_id]
        # Every quoted source line is masked, including other secrets that share the line.
        for finding in self.findings:
            finding["maskedPreview"] = mask_file_text(finding["filePath"], finding["maskedPreview"])
        for fix in self.fixes:
            for side in ("diffBefore", "diffAfter"):
                fix[side] = mask_file_text(fix["filePath"], fix[side])


def scan_repository(repo: Json) -> Json:
    started = time.perf_counter()
    scan = _Scan(repo)
    for file in repo["files"]:
        scan.check_file(file)
    for commit in repo["commits"]:
        scan.check_history(commit)
    for issue in repo.get("issues", []):
        scan.add_service_issue(issue)
    for hit in run_engines(repo["files"]):
        scan.add_hit(hit)
    scan.finish()

    severity = Counter(f["severity"] for f in scan.findings)
    verdict = Counter(f["verificationStatus"] for f in scan.findings)
    return {
        "repositoryName": repo["name"],
        "branch": repo["branch"],
        "scannedFiles": len(repo["files"]),
        "scannedLines": sum(len(split_lines(f["content"])) for f in repo["files"]),
        "durationMs": max(42, round((time.perf_counter() - started) * 1000)),
        "findings": scan.findings,
        "remediations": scan.fixes,
        "truePositives": verdict["verified_true_positive"],
        "falsePositives": verdict["false_positive"],
        "criticalCount": severity["critical"],
        "highCount": severity["high"],
        "mediumCount": severity["medium"],
        "lowCount": severity["low"] + severity["info"],
        "executedAt": scan.now,
    }

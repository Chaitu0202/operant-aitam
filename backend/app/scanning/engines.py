"""Optional extra scanners: Bandit, Semgrep, Gitleaks and TruffleHog.

NETRA's own rules always run. Name extra engines in NETRA_ENGINES to add their results. Each one
runs as a separate program on a temporary copy of the files, which is deleted afterwards.
"""

import json
import logging
import re
import shutil
import subprocess
import sys
import tempfile
from collections.abc import Callable, Iterable
from dataclasses import dataclass
from pathlib import Path, PurePosixPath
from typing import Any

from app.core.config import setting

logger = logging.getLogger(__name__)
TIME_LIMIT = 120
_SEMGREP_RULES = Path(__file__).with_name("semgrep_rules.yml")


@dataclass(frozen=True)
class Hit:
    engine: str
    path: str
    line: int
    title: str
    category: str
    severity: str
    preview: str
    reason: str
    advice: str


def _parse_bandit(output: str) -> Iterable[Hit]:
    for r in json.loads(output)["results"]:
        yield Hit(
            f"Bandit {r['test_id']}", r["filename"], r["line_number"],
            r["test_name"].replace("_", " ").capitalize(), "code_pattern", r["issue_severity"].lower(),
            "Reported by Bandit", r["issue_text"], "Review this line and use a safer alternative.",
        )  # fmt: skip


def _parse_semgrep(output: str) -> Iterable[Hit]:
    levels = {"ERROR": "high", "WARNING": "medium"}
    for r in json.loads(output)["results"]:
        rule = r["check_id"].split(".")[-1]
        yield Hit(
            f"Semgrep {rule}", r["path"], r["start"]["line"], rule.replace("-", " ").capitalize(),
            "code_pattern", levels.get(r["extra"]["severity"], "low"), "Reported by Semgrep",
            r["extra"]["message"], "Review this line and use a safer alternative.",
        )  # fmt: skip


def _secret(engine: str, path: str, line: int, kind: str) -> Hit:
    return Hit(
        engine, path, line, f"Possible key: {kind}", "secret", "high", "Value hidden",
        "This matches a known key format.", "Replace the key and load it from a secret store.",
    )  # fmt: skip


def _parse_gitleaks(output: str) -> Iterable[Hit]:
    for r in json.loads(output or "[]"):
        yield _secret("Gitleaks", r["File"], r["StartLine"], r["RuleID"].replace("-", " "))


def _parse_trufflehog(output: str) -> Iterable[Hit]:
    for row in output.splitlines():
        r = json.loads(row) if row.startswith("{") else {}
        place = r.get("SourceMetadata", {}).get("Data", {}).get("Filesystem")
        if place:
            yield _secret("TruffleHog", place["file"], place.get("line", 1), r["DetectorName"])


@dataclass(frozen=True)
class Engine:
    command: Callable[[], list[str]]
    parse: Callable[[str], Iterable[Hit]]


ENGINES: dict[str, Engine] = {
    "bandit": Engine(lambda: [sys.executable, "-m", "bandit", "-q", "-r", "-f", "json", "."], _parse_bandit),
    "semgrep": Engine(
        lambda: ["semgrep", "scan", "--quiet", "--json", "--metrics=off", "--disable-version-check",
                 "--no-git-ignore", "--config", str(_SEMGREP_RULES), "."],
        _parse_semgrep,
    ),
    "gitleaks": Engine(
        lambda: ["gitleaks", "dir", ".", "--no-banner", "--redact", "--exit-code", "0",
                 "--report-format", "json", "--report-path", "-"],
        _parse_gitleaks,
    ),
    # Verification would send each key to its provider, so it stays off.
    "trufflehog": Engine(
        lambda: ["trufflehog", "filesystem", ".", "--json", "--no-verification", "--no-update"],
        _parse_trufflehog,
    ),
}  # fmt: skip


def _write_copy(files: list[dict[str, Any]], folder: Path) -> None:
    for file in files:
        parts = [re.sub(r'[<>:"|?*\x00-\x1f]', "_", p) for p in re.split(r"[\\/]", file["path"])]
        safe = PurePosixPath(*[p for p in parts if p not in ("", ".", "..")] or ["file"])
        target = folder / safe
        try:
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_text(file["content"], encoding="utf-8", newline="")
        except OSError:
            logger.warning("One uploaded file could not be copied for the extra scanners.")


def run_engines(files: list[dict[str, Any]]) -> list[Hit]:
    names = [n for n in re.split(r"[\s,]+", setting("NETRA_ENGINES").lower()) if n in ENGINES]
    if not names or not files:
        return []
    paths = {f["path"].replace("\\", "/").lstrip("/"): f["path"] for f in files}
    hits: list[Hit] = []
    with tempfile.TemporaryDirectory(prefix="netra-scan-", ignore_cleanup_errors=True) as folder:
        _write_copy(files, Path(folder))
        for name in names:
            engine = ENGINES[name]
            command = engine.command()
            if name == "semgrep" and sys.platform == "win32":
                # On Windows it leaves helper programs running after every scan.
                logger.warning("Semgrep is skipped on Windows. Use the Docker image, Linux or macOS for it.")
                continue
            if not shutil.which(command[0]):
                logger.warning("%s is listed in NETRA_ENGINES but is not installed.", name)
                continue
            try:
                done = subprocess.run(
                    command, cwd=folder, stdin=subprocess.DEVNULL, capture_output=True, text=True, encoding="utf-8",
                    timeout=TIME_LIMIT, check=False,
                )  # fmt: skip
                found = list(engine.parse(done.stdout))
            except (subprocess.TimeoutExpired, OSError, ValueError, KeyError, TypeError):
                logger.warning("%s did not finish, so its results were left out.", name)
                continue
            for hit in found:
                local = hit.path.replace("\\", "/").removeprefix("./")
                if original := paths.get(local):
                    hits.append(Hit(**{**hit.__dict__, "path": original}))
    return hits

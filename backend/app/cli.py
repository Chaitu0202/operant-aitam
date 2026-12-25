"""Commands for the terminal and CI.

python -m app.cli scan FOLDER    scan a real git repository
python -m app.cli new-key        create a NETRA_STORAGE_KEY
"""

import argparse
import sys
from collections.abc import Sequence
from pathlib import Path

from cryptography.fernet import Fernet
from git import InvalidGitRepositoryError, NoSuchPathError

from app.scanning.git_history import read_repository
from app.scanning.scanner import scan_repository

LEVELS = ["critical", "high", "medium", "low", "info"]


def scan(folder: str, fail_on: str, skip: Sequence[str] = ()) -> int:
    """Returns 1 when something at least as serious as `fail_on` was found, so CI can stop."""
    try:
        repo = read_repository(Path(folder))
    except (InvalidGitRepositoryError, NoSuchPathError):
        print(f"{folder} is not a git repository.", file=sys.stderr)
        return 2
    repo["files"] = [f for f in repo["files"] if not f["path"].startswith(tuple(skip))]
    result = scan_repository(repo)
    found = [f for f in result["findings"] if f["verificationStatus"] != "false_positive"]
    for f in sorted(found, key=lambda f: LEVELS.index(f["severity"])):
        print(f"{f['severity']:<9}{f['filePath']}:{f['lineNumber']}  {f['title']}  {f['maskedPreview']}")
    print(f"{result['scannedFiles']} files checked, {len(found)} issues found.")
    return int(any(LEVELS.index(f["severity"]) <= LEVELS.index(fail_on) for f in found))


def main(arguments: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="python -m app.cli")
    commands = parser.add_subparsers(dest="command", required=True)
    scanning = commands.add_parser("scan", help="scan a git repository for exposed keys and risky code")
    scanning.add_argument("folder")
    scanning.add_argument("--fail-on", choices=LEVELS, default="high")
    scanning.add_argument("--skip", action="append", default=[], help="leave out paths starting with this")
    commands.add_parser("new-key", help="create a NETRA_STORAGE_KEY")
    given = parser.parse_args(arguments)
    if given.command == "new-key":
        print(Fernet.generate_key().decode())
        return 0
    return scan(given.folder, given.fail_on, given.skip)


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")  # type: ignore[union-attr]
    sys.exit(main())

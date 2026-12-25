"""Reads a real git repository from disk, including keys deleted in earlier commits."""

from pathlib import Path
from typing import Any

from git import Repo
from git.objects import Commit

from app.scanning.masking import mask_text
from app.scanning.rules import SECRET_RULES

Json = dict[str, Any]
MAX_FILE = 1_000_000
MAX_COMMITS = 500


def _deleted_key(commit: Commit) -> tuple[str, str] | None:
    """The kind of key this commit removed and from which file, if any. Its value is never returned."""
    if not commit.parents:
        return None
    for change in commit.parents[0].diff(commit, create_patch=True, unified=0):
        patch = change.diff if isinstance(change.diff, bytes) else change.diff.encode()
        removed = [line[1:] for line in patch.decode(errors="replace").splitlines() if line.startswith("-")]
        for rule in SECRET_RULES:
            if any(rule.pattern.search(line) for line in removed):
                return rule.label, change.a_path or ""
    return None


def read_repository(folder: Path, max_commits: int = MAX_COMMITS) -> Json:
    """Only files that git tracks are read, so build output and .env files are left alone."""
    repo = Repo(folder, search_parent_directories=True)
    root = Path(repo.working_tree_dir or folder)
    files = []
    for path in repo.git.ls_files("-z").split("\0"):
        file = root / path
        # A link could point outside the repository.
        if not path or file.is_symlink() or not file.is_file() or file.stat().st_size > MAX_FILE:
            continue
        try:
            content = file.read_text(encoding="utf-8")
        except UnicodeDecodeError:
            continue
        files.append({"path": path, "language": file.suffix.lstrip(".") or "text", "content": content})
    # In a partial download the oldest commits have no parent to compare with.
    cut_off = Path(repo.git_dir) / "shallow"
    oldest = set(cut_off.read_text().split()) if cut_off.is_file() else set()
    commits = []
    for commit in repo.iter_commits(max_count=max_commits) if repo.head.is_valid() else []:
        complete = commit.hexsha not in oldest
        deleted = _deleted_key(commit) if complete else None
        commits.append(
            {
                "hash": commit.hexsha[:7],
                "author": str(commit.author),
                "date": commit.committed_datetime.strftime("%Y-%m-%d %H:%M"),
                "message": mask_text(str(commit.summary)),
                "filesChanged": [str(name) for name in commit.stats.files] if complete else [],
                **(
                    {
                        "removedSecretSummary": f"{deleted[0]} deleted here can still be read.",
                        "removedSecret": {"kind": deleted[0], "path": deleted[1]},
                    }
                    if deleted
                    else {}
                ),
            }
        )
    branch = "detached" if repo.head.is_detached else repo.active_branch.name
    head = repo.head.commit.hexsha if repo.head.is_valid() else ""
    repo.close()
    return {
        "name": root.name, "branch": branch, "commit": head, "generalWording": True, "files": files, "commits": commits,
    }  # fmt: skip

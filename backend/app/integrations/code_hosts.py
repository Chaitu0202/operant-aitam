"""Downloads repositories from GitHub, GitLab and Bitbucket. Read-only.

A repository is untrusted: nothing in it is run, links inside it are not followed, and it is deleted
from disk as soon as it has been read.
"""

import base64
import os
import re
import subprocess
import tempfile
from dataclasses import dataclass
from pathlib import Path
from typing import Any
from urllib.parse import urlsplit

from app.core.config import setting
from app.core.errors import ApiError
from app.scanning.git_history import read_repository

Json = dict[str, Any]
TIME_LIMIT = 120
COMMITS = 50
MAX_FILES = 5000
_PART = r"\.?[A-Za-z0-9_][A-Za-z0-9_.-]*"

# Git may only use HTTPS, must never ask for a password, and must not use passwords saved on this
# computer: NETRA sees only what its own token allows.
_GIT_SETTINGS = {
    "credential.helper": "",
    "core.symlinks": "false",
    "core.longpaths": "true",
    "core.autocrlf": "false",
    "protocol.allow": "never",
    "protocol.https.allow": "always",
}


@dataclass(frozen=True)
class CodeHost:
    name: str
    site: str
    token_setting: str
    token_user: str
    site_setting: str = ""
    groups: bool = False

    @property
    def address(self) -> str:
        own = setting(self.site_setting).rstrip("/") if self.site_setting else ""
        if own and not own.startswith("https://"):
            raise ApiError(400, f"{self.site_setting} must start with https://.")
        return own or self.site

    def path_of(self, text: str) -> str:
        """Turns "owner/name" or a pasted web address into "owner/name"."""
        path = text.strip()
        if "://" in path:
            address = urlsplit(path)
            if address.hostname != urlsplit(self.address).hostname:
                raise ApiError(400, f"That address is not on {urlsplit(self.address).hostname}.")
            path = address.path.split("/-/")[0]
            if not self.groups:
                path = "/".join(path.strip("/").split("/")[:2])
        path = path.strip("/").removesuffix(".git")
        if not re.fullmatch(f"{_PART}(/{_PART}){'+' if self.groups else ''}", path):
            raise ApiError(400, "Write the repository as owner/name, or paste its web address.")
        return path

    def latest_commit(self, path: str) -> str:
        return self._git("ls-remote", "--", f"{self.address}/{path}.git", "HEAD").split("\t")[0]

    def download(self, path: str) -> Json:
        with tempfile.TemporaryDirectory(prefix="netra-repo-", ignore_cleanup_errors=True) as folder:
            target = Path(folder) / "code"
            address = f"{self.address}/{path}.git"
            self._git("clone", "--quiet", f"--depth={COMMITS}", "--no-tags", "--", address, str(target))
            repo = read_repository(target, COMMITS)
        if not repo["files"]:
            raise ApiError(400, f"{path} has no files to scan yet.")
        if len(repo["files"]) > MAX_FILES:
            raise ApiError(400, f"{path} has more than {MAX_FILES:,} files, which is too many to scan here.")
        return repo

    def _git(self, *arguments: str) -> str:
        options = dict(_GIT_SETTINGS)
        if token := setting(self.token_setting):
            login = base64.b64encode(f"{self.token_user}:{token}".encode()).decode()
            options[f"http.{self.address}/.extraHeader"] = f"Authorization: Basic {login}"
        # Passed through the environment, so the token is not visible in the list of running programs.
        environment = {
            **os.environ, "GIT_TERMINAL_PROMPT": "0", "GIT_LFS_SKIP_SMUDGE": "1", "LC_ALL": "C",
            "GIT_CONFIG_COUNT": str(len(options)),
        }  # fmt: skip
        for n, (key, value) in enumerate(options.items()):
            environment |= {f"GIT_CONFIG_KEY_{n}": key, f"GIT_CONFIG_VALUE_{n}": value}
        # Files instead of pipes: a helper program left behind after a timeout cannot hold NETRA up.
        with tempfile.TemporaryFile() as output, tempfile.TemporaryFile() as errors:
            try:
                done = subprocess.run(
                    ["git", *arguments], env=environment, stdin=subprocess.DEVNULL, stdout=output,
                    stderr=errors, timeout=TIME_LIMIT, check=False,
                )  # fmt: skip
            except subprocess.TimeoutExpired:
                raise ApiError(504, f"{self.name} took too long. Try again, or use a smaller repository.") from None
            except FileNotFoundError:
                raise ApiError(503, "Git is not installed. Install it from https://git-scm.com first.") from None
            output.seek(0)
            errors.seek(0)
            if done.returncode:
                raise self._explain(errors.read().decode(errors="replace"))
            return output.read().decode(errors="replace")

    def _explain(self, problem: str) -> ApiError:
        if re.search(r"resolve host|connect to|timed out|connection", problem, re.IGNORECASE):
            return ApiError(502, f"Could not reach {self.name}. Check your internet connection.")
        if setting(self.token_setting):
            return ApiError(404, f"{self.name} did not find that repository, or {self.token_setting} may not read it.")
        return ApiError(
            404,
            f"{self.name} did not find that repository. If it is private, add {self.token_setting} to the .env file.",
        )


CODE_HOSTS = {
    "conn-github": CodeHost("GitHub", "https://github.com", "GITHUB_TOKEN", "x-access-token"),
    "conn-gitlab": CodeHost("GitLab", "https://gitlab.com", "GITLAB_TOKEN", "oauth2", "GITLAB_URL", groups=True),
    "conn-bitbucket": CodeHost("Bitbucket", "https://bitbucket.org", "BITBUCKET_TOKEN", "x-token-auth"),
}

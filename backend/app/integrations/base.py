"""What every connected service has in common."""

from collections.abc import Callable
from dataclasses import dataclass, field
from datetime import UTC, datetime
from typing import Any, Literal

import httpx

from app.core.config import setting

Json = dict[str, Any]
Settings = dict[str, str]
Severity = Literal["critical", "high", "medium", "low"]
OLD_KEY_DAYS = 90


class ServiceError(Exception):
    """Shown to the person using NETRA, so it never contains a key or an address with a password."""


@dataclass
class Report:
    """What one check found."""

    #: What was looked at, such as "2 clusters".
    covers: str = ""
    #: How many things were checked.
    checked: int = 0
    issues: list[Json] = field(default_factory=list)
    #: Text to scan for keys, such as container settings: name -> content.
    texts: dict[str, str] = field(default_factory=dict)
    #: Parts that could not be checked. They are shown, so a gap never looks like a clean result.
    skipped: list[str] = field(default_factory=list)
    #: Look for personal data in the texts as well.
    personal_data: bool = False

    def add(self, severity: Severity, title: str, resource: str, why: str, advice: str, detail: str = "") -> None:
        self.issues.append(
            {
                "severity": severity, "title": title, "filePath": resource, "maskedPreview": detail or title,
                "verificationReason": why, "recommendedAction": advice,
            }
        )  # fmt: skip


@dataclass(frozen=True)
class Connection:
    name: str
    permissions: tuple[str, ...]
    description: str
    #: Names in .env that must be filled in.
    settings: tuple[str, ...]

    def missing(self) -> list[str]:
        return [name for name in self.settings if not setting(name)]


@dataclass(frozen=True)
class Service(Connection):
    """A service NETRA reads. `check` gets the settings, and the names people added (such as images)."""

    check: Callable[[Settings, list[str]], Report]
    optional: tuple[str, ...] = ()
    #: What to type on the page, for services that need a name.
    target: str = ""

    def values(self) -> Settings:
        return {name: setting(name) for name in (*self.settings, *self.optional)}


@dataclass(frozen=True)
class Channel(Connection):
    """A place NETRA sends alerts to: settings, title, lines."""

    send: Callable[[Settings, str, list[str]], None]
    optional: tuple[str, ...] = ()

    def values(self) -> Settings:
        return {name: setting(name) for name in (*self.settings, *self.optional)}


def web(**options: Any) -> httpx.Client:
    return httpx.Client(timeout=20, **options)


def read(client: httpx.Client, service: str, url: str, **options: Any) -> Any:
    """Gets JSON, or explains in plain words why it could not."""
    try:
        answer = client.get(url, **options)
    except (httpx.HTTPError, httpx.InvalidURL):
        raise ServiceError(f"Could not reach {service}. Check the address and your internet connection.") from None
    if answer.status_code in (401, 403):
        raise ServiceError(f"{service} refused the key, or the key may not read this.")
    if answer.status_code == 404:
        raise ServiceError(f"{service} did not find that. Check the names in .env.")
    if not answer.is_success:
        raise ServiceError(f"{service} answered with an error ({answer.status_code}). Try again later.")
    try:
        return answer.json()
    except ValueError:
        raise ServiceError(f"{service} sent an answer that could not be read.") from None


def age_in_days(moment: datetime | str) -> int:
    at = datetime.fromisoformat(moment) if isinstance(moment, str) else moment
    return (datetime.now(UTC) - (at if at.tzinfo else at.replace(tzinfo=UTC))).days


def age_in_minutes(moment: str) -> float:
    return (datetime.now(UTC) - datetime.fromisoformat(moment)).total_seconds() / 60


def counted(n: int, word: str) -> str:
    return f"{n:,} {word if n == 1 else word + 's'}"

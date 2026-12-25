"""Small helpers for text that people read."""

import re
from typing import Any

_CODE = r"(?:FND|REM|EMP)-\d+"
_CODES = re.compile(rf"\b{_CODE}\b")
_CODES_IN_BRACKETS = re.compile(rf"\s*\((?:{_CODE}(?:,\s*|\s+and\s+)?)+\)")


def clip(text: str, limit: int) -> str:
    return text if len(text) <= limit else f"{text[: limit - 1].rstrip()}…"


def count(n: int, one: str, many: str = "") -> str:
    return f"{n} {one if n == 1 else many or one + 's'}"


def unformatted(text: str) -> str:
    """Answers are shown as plain text and read aloud, so formatting marks are removed."""
    return re.sub(r"[*_#`]", "", text)


def with_names(text: str, state: dict[str, Any]) -> str:
    """Replaces internal codes such as FND-001 with the names people know."""
    names = {e["id"]: e["name"] for e in state["employees"]}
    names |= {r["id"]: r["title"] for r in state["remediations"]}
    names |= {f["id"]: f"{f['title']} in {f['filePath'].split('/')[-1]}" for f in state["findings"]}
    return _CODES.sub(lambda m: names.get(m[0], "this item"), _CODES_IN_BRACKETS.sub("", text))

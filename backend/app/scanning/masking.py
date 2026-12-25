"""Hides credential values. Everything that leaves the server or reaches the AI passes through here."""

import re
from collections.abc import Callable

HIDDEN = "••••••••"
PARTLY_HIDDEN = "••••"

_TOKENS = [
    re.compile(pattern, re.ASCII)
    for pattern in (
        r"\bA(?:KIA|SIA)[0-9A-Z]{16}\b",
        r"\b[srp]k_(?:live|test)_\w{8,}",
        r"\bgh[opusr]_[A-Za-z0-9]{20,}\b",
        r"\bgithub_pat_\w{20,}\b",
        r"\bxox[a-z]-[\w-]{10,}",
        r"\bAIza[\w-]{30,}",
        r"\bsk-[\w-]{20,}",
        r"\bAQ\.[\w-]{20,}",
        r"\bbn-[0-9a-f]{20,}",
        r"\beyJ[\w-]+\.[\w-]+\.[\w-]+",
    )
]

_SENSITIVE_NAME = (
    r"[\w.-]{0,40}(?:password|passwd|pwd|secret|token|api[_-]?key|access[_-]?key"
    r"|private[_-]?key|credential)[\w.-]{0,40}"
)
_FLAGS = re.IGNORECASE | re.ASCII
_PRIVATE_KEY = re.compile(
    r"(-----BEGIN [A-Z ]*PRIVATE KEY-----)([\s\S]*?)(-----END [A-Z ]*PRIVATE KEY-----|\Z)"
)
_URL_PASSWORD = re.compile(r"(\b[a-z][a-z0-9+.-]{0,20}://[^\s:/@'\"`]*:)([^\s'\"`]+)(@)", _FLAGS)
_QUOTED_VALUE = re.compile(
    rf"({_SENSITIVE_NAME}[\"']?\s*(?:=>|[:=])\s*)([\"'`])((?:\\[^\r\n]|(?!\2)[^\r\n])+)\2", _FLAGS
)
_BARE_VALUE = re.compile(
    rf"^(\s*(?:-\s+)?(?:(?:export|ENV|ARG)\s+)?{_SENSITIVE_NAME}[ \t]*[:=][ \t]*)([^\s\"'`#][^\s#]*)",
    _FLAGS | re.MULTILINE,
)
#: Kubernetes style: the sensitive name and its value sit on separate lines.
_NAMED_VALUE = re.compile(
    rf"(\bname:[ \t]*[\"']?{_SENSITIVE_NAME}[\"']?[ \t]*\r?\n[ \t]*value:[ \t]*)(\S[^\r\n]*)", _FLAGS
)
_SPOKEN_VALUE = re.compile(
    rf"(\b{_SENSITIVE_NAME}[ \t]*(?:[:=]|\bis\b)[ \t]*)(?=\S*[\d!@#$%^&*_])([^\s\"'`,;]{{6,}})", _FLAGS
)
_REFERENCE = re.compile(r"(?:\$[{(\w]|process\.env|os\.environ|\{\{)", re.ASCII)
_NATIONAL_ID = re.compile(r"\b\d{3}-\d{2}-\d{4}\b", re.ASCII)
_EMAIL = re.compile(r"[\w.%+-]+(@[a-z0-9.-]+\.[a-z]{2,})", _FLAGS)
_SOURCE_CODE = re.compile(r"\.(?:[cm]?[jt]sx?|py|md)\Z", re.IGNORECASE)
_TABLE = re.compile(r"\.(?:csv|tsv)\Z", re.IGNORECASE)


def _ends(match: re.Match[str]) -> str:
    text = match.group()
    return HIDDEN if len(text) <= 12 else f"{text[:4]}{PARTLY_HIDDEN}{text[-4:]}"


def _unless_safe(rewrite: Callable[[re.Match[str]], str], value_group: int) -> Callable[[re.Match[str]], str]:
    """Leaves references such as ${VAR} and values that are already hidden as they are."""

    def replace(match: re.Match[str]) -> str:
        value = match.group(value_group)
        if _REFERENCE.match(value) or PARTLY_HIDDEN in value:
            return match.group()
        return rewrite(match)

    return replace


def mask_text(text: str, *, bare_values: bool = False, emails: bool = False) -> str:
    """Removes credential values and national IDs while keeping the line structure."""
    out = _PRIVATE_KEY.sub(lambda m: m[1] + re.sub(r"[^\r\n]+", HIDDEN, m[2]) + m[3], text)
    out = _URL_PASSWORD.sub(lambda m: m[0] if _REFERENCE.match(m[2]) else f"{m[1]}{HIDDEN}{m[3]}", out)
    for token in _TOKENS:
        out = token.sub(_ends, out)
    out = _QUOTED_VALUE.sub(_unless_safe(lambda m: f"{m[1]}{m[2]}{HIDDEN}{m[2]}", 3), out)
    if bare_values:
        out = _NAMED_VALUE.sub(_unless_safe(lambda m: f'{m[1]}"{HIDDEN}"', 2), out)
        out = _BARE_VALUE.sub(_unless_safe(lambda m: m[1] + HIDDEN, 2), out)
    out = _NATIONAL_ID.sub("•••-••-••••", out)
    return _EMAIL.sub(lambda m: PARTLY_HIDDEN + m[1], out) if emails else out


def mask_file_text(path: str, text: str) -> str:
    return mask_text(
        text,
        bare_values=not _SOURCE_CODE.search(path),
        emails=bool(_TABLE.search(path)) or "export" in path,
    )


def mask_message(text: str) -> str:
    """For text people type or say, where a secret can sit in the middle of a sentence."""
    return _SPOKEN_VALUE.sub(
        lambda m: m[0] if PARTLY_HIDDEN in m[2] else m[1] + HIDDEN, mask_text(text, bare_values=True)
    )


def mask_secret(raw: str) -> str:
    clean = raw.strip()
    return HIDDEN if len(clean) <= 16 else f"{clean[:4]}{PARTLY_HIDDEN}{clean[-4:]}"

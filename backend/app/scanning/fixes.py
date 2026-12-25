"""Builds proposed fixes that are valid in the language of the file they target."""

import json
import re
from typing import NamedTuple

_LITERAL = re.compile(r"(['\"`])((?:\\.|(?!\1).)*)\1")
_SQL = re.compile(
    r"^(.*?)([\"'])(SELECT\s(?:(?!\2).)*)\2\s*\+\s*([A-Za-z_$][\w$.]*)"
    r"(?:\s*\+\s*([\"'])((?:(?!\5).)*)\5)?(\s*[;,)]*\s*)\Z",
    re.IGNORECASE | re.ASCII,
)


class _Literal(NamedTuple):
    start: int
    end: int
    quote: str
    body: str


def _manual(what: str) -> str:
    return f"Manual change needed: {what}"


def _literal_around(line: str, target: str) -> _Literal | None:
    for m in _LITERAL.finditer(line):
        if target in m[2]:
            return _Literal(m.start(), m.end(), m[1], m[2])
    return None


def build_secret_fix(*, line: str, target: str, language: str, env_name: str, file_content: str) -> str:
    """Replaces `target` (the key, or the whole URI for a database password) with a safe reference."""
    literal = _literal_around(line, target)
    fallback = _manual(f"remove this value and load {env_name} from your secret manager.")
    builders = {"js": _js_fix, "python": _python_fix, "bash": _bash_fix}
    if builder := builders.get(language):
        return builder(line, target, env_name, literal) or fallback
    if language == "dockerfile":
        if re.search(r"^\s*(?:ENV|ARG)\s+[\w.-]+(?:=|\s+)\S+\s*\Z", line, re.IGNORECASE | re.ASCII):
            return f"# {env_name} removed from the image: supply it when the container runs"
    elif language == "yaml":
        if re.search(r"^\s*value:\s", line) and re.search(r"^kind:", file_content, re.MULTILINE):
            return f"valueFrom:\n  secretKeyRef:\n    name: app-secrets\n    key: {env_name.lower()}"
    elif language == "env" and (key := re.match(r"\s*(?:export\s+)?[\w.]+\s*=", line, re.ASCII)):
        return key[0].strip()
    return fallback


def _replaces_all(literal: _Literal, target: str) -> bool:
    # A database URI may carry ?options after the matched part; the variable replaces all of it.
    return literal.body == target or ("://" in target and literal.body.startswith(target))


def _js_fix(line: str, target: str, env_name: str, literal: _Literal | None) -> str | None:
    if not literal:
        return None
    before, after = line[: literal.start], line[literal.end :]
    env = f"process.env.{env_name}"
    if _replaces_all(literal, target):
        if re.search(r"<[\w.]+\b[^>]*\s[\w-]+=\Z", before, re.ASCII):
            return f"{before}{{{env}}}{after}".strip()
        stands_alone = re.search(r"(?:[:=(,\[]|\breturn)\s*\Z", before) and re.match(r"\s*(?:[,;)\]}]|\Z)", after)
        value = f"{env} ?? ''" if stands_alone else f"({env} ?? '')"
        return f"{before}{value}{after}".strip()

    def part(text: str) -> str:
        return text if literal.quote == "`" else text.replace("`", "\\`").replace("${", "\\${")

    head, tail = literal.body.split(target, 1)
    return f"{before}`{part(head)}${{{env}}}{part(tail)}`{after}".strip()


def _python_fix(line: str, target: str, env_name: str, literal: _Literal | None) -> str | None:
    # A letter right before the quote means an f-string or similar, which needs a person.
    if not literal or re.search(r"[a-z]\Z", line[: literal.start], re.IGNORECASE):
        return None
    value = f'os.environ["{env_name}"]'
    if not _replaces_all(literal, target):
        q = literal.quote
        head, tail = literal.body.split(target, 1)
        value = f"({q}{head}{q} + {value} + {q}{tail}{q})"
    return f"{line[: literal.start]}{value}{line[literal.end :]}".strip()


def _bash_fix(line: str, target: str, env_name: str, literal: _Literal | None) -> str | None:
    reference = f"${{{env_name}:?Set via secret vault}}"
    if literal and literal.quote == "'":
        # Single quotes would stop the variable from expanding.
        if re.search(r"[\"$`\\]", literal.body):
            return None
        body = literal.body.replace(target, reference, 1)
        return f'{line[: literal.start]}"{body}"{line[literal.end :]}'.strip()
    return line.replace(target, reference, 1).strip()


def build_sql_fix(line: str, language: str) -> str:
    """Rewrites "SELECT … = '" + value + "'" as a parameterized query when that is safe."""
    fallback = _manual("pass the value as a bound query parameter instead of joining it into the SQL text.")
    match = _SQL.search(line) if language == "js" else None
    if not match:
        return fallback
    before, quote, head, value, _, tail, end = match.groups(default="")
    if head.endswith("'") and tail.startswith("'"):
        head, tail = head[:-1], tail[1:]
    # Only a value compared on its own can become a parameter (not LIKE '%…%', a table name, etc.).
    if not re.search(r"[=<>]\s*\Z", head) or re.match(r"[\w%']", tail, re.ASCII) or "\\" in head + tail:
        return fallback
    sql = f"{head}$1{tail}"
    text = json.dumps(sql, ensure_ascii=False) if quote in sql else f"{quote}{sql}{quote}"
    return f"{before}{{ text: {text}, values: [{value}] }}{end}".strip()

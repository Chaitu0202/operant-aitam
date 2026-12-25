"""What the scanner looks for. Add a rule here to detect something new."""

import re
from collections.abc import Callable
from dataclasses import dataclass
from typing import Any

from app.scanning.fixes import build_sql_fix


@dataclass(frozen=True)
class SecretRule:
    id: str
    label: str
    pattern: re.Pattern[str]
    severity: str
    method: str
    advice: str
    env_name: str


@dataclass(frozen=True)
class FixTemplate:
    title: Callable[[str], str]
    rationale: str
    #: (line, language, file text) -> (before, after)
    build: Callable[[str, str, str], tuple[str, str]]


@dataclass(frozen=True)
class LineRule:
    pattern: re.Pattern[str]
    #: The finding's fixed fields.
    finding: dict[str, Any]
    #: Only checked in this language, when set.
    language: str | None = None
    #: Affected areas. Worked out from the file path when empty.
    scope: tuple[str, ...] = ()
    fix: FixTemplate | None = None


SECRET_RULES = [
    SecretRule(
        "aws-key", "AWS access key", re.compile(r"\b(AKIA[0-9A-Z]{16})\b", re.ASCII), "critical",
        "Key format AWS-IAM-01",
        "Turn off this key in AWS, create a new one and keep it in AWS Secrets Manager.",
        "AWS_ACCESS_KEY_ID",
    ),
    SecretRule(
        "stripe-key", "Stripe secret key",
        re.compile(r"\b(sk_(?:live|test)_[A-Za-z0-9_]{16,})\b", re.ASCII), "high",
        "Key format PAY-STR-02",
        "Replace the key in Stripe, then load the new one from an environment variable.",
        "STRIPE_SECRET_KEY",
    ),
    SecretRule(
        "gh-pat", "GitHub access token", re.compile(r"\b(ghp_[A-Za-z0-9]{20,})\b", re.ASCII), "critical",
        "Key format VCS-GH-04",
        "Revoke this token in GitHub and use one with limited access, stored in CI secrets.",
        "GITHUB_SYNC_TOKEN",
    ),
    SecretRule(
        "db-uri-creds", "Database password",
        re.compile(
            r"(postgres(?:ql)?://[a-zA-Z0-9_.-]+:([^@\s'\"`]+)@[a-zA-Z0-9_.-]+(?::[0-9]+)?/[a-zA-Z0-9_.-]+)"
        ),
        "critical", "Connection string check",
        "Change the database password and load the connection string from a secret store.",
        "DATABASE_URL",
    ),
    SecretRule(
        "jwt-secret-assign", "Sign-in secret",
        re.compile(r"(?:jwt(?:Signing)?Secret|JWT_SECRET)\s*[:=]\s*['\"]([^'\"]{12,})['\"]"), "high",
        "Key format AUTH-JWT-03",
        "Create a new secret and load it from a secret store. Everyone will need to sign in again.",
        "JWT_SIGNING_SECRET",
    ),
]  # fmt: skip


def _finding(title: str, category: str, severity: str, confidence: int, method: str, reason: str,
             employee: str, action: str, status: str = "verified_true_positive") -> dict[str, Any]:  # fmt: skip
    return {
        "title": title, "category": category, "severity": severity, "confidence": confidence,
        "detectionMethod": method, "verificationStatus": status, "verificationReason": reason,
        "assignedEmployeeId": employee, "recommendedAction": action,
    }  # fmt: skip


def _normal_user(_line: str, _language: str, content: str) -> tuple[str, str]:
    # The official Node images ship a "node" user; other images may not, so use a plain UID.
    node_image = re.search(r"^FROM\s+(?:\S*/)?node(?::|\s|$)", content, re.IGNORECASE | re.MULTILINE)
    return "USER root", "USER node" if node_image else "USER 1000"


LINE_RULES = [
    LineRule(
        re.compile(r"SELECT\s+.*['\"]\s*\+\s*\w+", re.IGNORECASE | re.ASCII),
        _finding(
            "SQL injection in account lookup", "code_pattern", "high", 94, "Code rule SQLI-01",
            "User input is joined straight into the query, so an attacker could change it.", "EMP-05",
            "Use parameterized queries ($1 placeholders) with a prepared statement.",
        ),
        fix=FixTemplate(
            lambda _name: "Pass the email as a query parameter",
            "The database then treats the email as data, never as part of the command.",
            lambda line, language, _content: (line.strip(), build_sql_fix(line, language)),
        ),
    ),
    LineRule(
        re.compile(r"createHash\(['\"]md5['\"]\)"),
        _finding(
            "Passwords hashed with MD5", "code_pattern", "medium", 97, "Code rule CRYPTO-MD5-02",
            "MD5 is fast to crack. Use bcrypt or Argon2 for passwords.", "EMP-05",
            "Replace MD5 with Argon2id or bcrypt using a per-user random salt.",
        ),
        scope=("Authentication Service",),
    ),
    LineRule(
        re.compile(r"(?<!def )(?<!function )(?<![\w.$])eval\s*\(|\b(?:window|globalThis)\.eval\s*\(", re.ASCII),
        _finding(
            "Code run with eval()", "code_pattern", "high", 95, "Code rule EXEC-EVAL-03",
            "Anyone who controls the input could run their own code.", "EMP-05",
            "Replace eval() with a deterministic expression parser or explicit allowlist switch.",
        ),
    ),
    LineRule(
        re.compile(r"rejectUnauthorized\s*:\s*false"),
        _finding(
            "Database certificate not checked", "infrastructure", "medium", 96, "Code rule TLS-VERIFY-01",
            "Someone on the network could read or change database traffic.", "EMP-13",
            "Set rejectUnauthorized: true and mount the internal CA bundle.",
        ),
    ),
    LineRule(
        re.compile(r"^\s*USER\s+root\s*\Z", re.IGNORECASE),
        _finding(
            "API container runs as root", "infrastructure", "high", 98, "Config rule DOCKER-ROOT-01",
            "If the app is broken into, the attacker controls the whole container.", "EMP-13",
            "Switch to the built-in non-root node user with read-only filesystem where possible.",
        ),
        language="dockerfile",
        scope=("Container Cluster", "CI/CD Pipeline"),
        fix=FixTemplate(
            lambda name: f"Run as a normal user in {name}", "The API does not need root access.", _normal_user
        ),
    ),
    LineRule(
        re.compile(r"privileged\s*:\s*true"),
        _finding(
            "Payments container runs privileged", "infrastructure", "critical", 98, "Config rule K8S-PRIV-02",
            "A privileged container can reach the server it runs on.", "EMP-13",
            "Set privileged: false, allowPrivilegeEscalation: false, and drop ALL Linux capabilities.",
        ),
        language="yaml",
        scope=("Production Payments", "Container Cluster"),
    ),
    LineRule(
        re.compile(r"dangerouslySetInnerHTML"),
        _finding(
            "Report HTML shown without cleaning", "code_pattern", "medium", 88, "Code rule REACT-XSS-01",
            "Check that the report is cleaned before it reaches this component.", "EMP-05",
            "Sanitize HTML through DOMPurify or render structured React nodes directly.", "needs_review",
        ),
        scope=("Frontend Portal",),
    ),
]  # fmt: skip

# The sample company's results name its own services. Real repositories get wording that fits any code.
GENERAL_WORDING = {
    "SQL injection in account lookup": "Possible SQL injection",
    "Passwords hashed with MD5": "Weak MD5 hash",
    "MD5 is fast to crack. Use bcrypt or Argon2 for passwords.":
        "MD5 is fast to crack, so it must not protect passwords.",
    "Database certificate not checked": "Certificate check turned off",
    "Someone on the network could read or change database traffic.":
        "Someone on the network could read or change the traffic.",
    "API container runs as root": "Container runs as root",
    "The API does not need root access.": "Most apps do not need root access.",
    "Payments container runs privileged": "Container runs privileged",
    "Report HTML shown without cleaning": "HTML shown without cleaning",
    "Check that the report is cleaned before it reaches this component.":
        "Check that the HTML is cleaned before it is shown.",
    "Pass the email as a query parameter": "Pass the value as a query parameter",
    "The database then treats the email as data, never as part of the command.":
        "The database then treats the value as data, never as part of the command.",
    "Customer export stored in the repository": "Personal data stored in the repository",
    "The file has customer emails, phone numbers and ID numbers.": "The file has email addresses or ID numbers.",
}  # fmt: skip

PLACEHOLDER_TERMS = (
    "example", "placeholder", "your_password", "your_key", "changeme", "do_not_use", "dummy",
    "sample_key", "iosfodnn7example", "localhost", "000000",
)  # fmt: skip

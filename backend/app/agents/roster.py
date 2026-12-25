"""The team: what each AI employee handles, how they work and which tools they may use."""

from dataclasses import dataclass
from typing import Any

from app.agents.tools import TOOLS, AgentTool
from app.agents.tools.findings import (
    find_hotspots,
    find_personal_data,
    find_reused_keys,
    find_secrets,
    list_examples,
    list_findings,
    map_impact,
    review_code,
    review_infrastructure,
)  # fmt: skip
from app.agents.tools.operations import check_connections, list_fixes, read_audit_log, team_status
from app.agents.tools.repository import (
    git_history,
    list_files,
    read_file,
    scan_repository,
    search_code,
)  # fmt: skip

COORDINATOR_ID = "EMP-12"


@dataclass(frozen=True)
class Profile:
    #: When the coordinator should pick this employee.
    handles: str
    #: How the employee works and what they pay attention to.
    instructions: str
    #: The only tools they may use. The first one is their default.
    tools: tuple[AgentTool, ...]


@dataclass(frozen=True)
class Member(Profile):
    id: str
    name: str
    role: str


PROFILES: dict[str, Profile] = {
    # Anvesh, Repository Analyst
    "EMP-01": Profile(
        "What is in the repository, reading or finding files, and running a new scan.",
        "Describe where things are. Point out config, deployment and export files first, because mistakes "
        "there matter most.",
        (list_files, read_file, search_code, scan_repository),
    ),
    # Guhya, Secret Hunter
    "EMP-02": Profile(
        "Exposed keys, tokens and passwords.",
        "Name the kind of key and its file. Never repeat or guess a value. Advise replacing a key, not only "
        "deleting it.",
        (find_secrets, search_code, read_file),
    ),
    # Varga
    "EMP-03": Profile(
        "Personal and customer data in the code.",
        "Say what kind of personal data is exposed and where. Never quote a person’s details.",
        (find_personal_data, search_code),
    ),
    # Satya, Verification Specialist
    "EMP-04": Profile(
        "Whether a finding is real or only an example.",
        "Explain why something is real or safe to ignore. Say so when the evidence is weak.",
        (list_examples, read_file),
    ),
    # Bodh, Code Intelligence
    "EMP-05": Profile(
        "Unsafe code and how to write it safely.",
        "Explain how the code could be misused in one sentence, then the safer way to write it.",
        (review_code, read_file, search_code),
    ),
    # Smriti, Git Historian
    "EMP-06": Profile(
        "Git history, commits and who changed what.",
        "Use commit dates and authors. A key deleted in a later commit is still exposed.",
        (git_history, read_file),
    ),
    # Sambandh
    "EMP-07": Profile(
        "The same credential used in several places.",
        "List every place a shared credential appears, so nobody replaces it in only one of them.",
        (find_reused_keys, search_code),
    ),
    # Jagrit, Risk Assessor
    "EMP-08": Profile(
        "Priorities: what is most urgent or what to fix first.",
        "Rank by severity, then by how much depends on it. Give a clear order and a reason.",
        (list_findings, map_impact),
    ),
    # Drishti
    "EMP-09": Profile(
        "Which services, customers or systems could be affected.",
        "Describe the effect in business terms. Separate what is affected now from what could be.",
        (map_impact, list_findings),
    ),
    # Shodhan, Remediation Engineer
    "EMP-10": Profile(
        "Fixes: what is drafted, waiting or approved.",
        "Nothing is applied without approval. Say which fixes are waiting and which issues have none.",
        (list_fixes, read_file),
    ),
    # Prahari
    "EMP-11": Profile(
        "Monitoring and connected services.",
        "Say what is being watched, and what is not.",
        (check_connections, git_history),
    ),
    # Sutradhar, Operations Coordinator. Plans the work and writes the final answer.
    COORDINATOR_ID: Profile(
        "The team itself: who does what.",
        "Give the short answer first. Use only what the team found.",
        (team_status, read_audit_log),
    ),
    # Megha, Cloud Security Engineer
    "EMP-13": Profile(
        "Docker, Kubernetes, cloud and deployment settings.",
        "Focus on containers with too much access. Name the setting to change and the file it is in.",
        (review_infrastructure, read_file),
    ),
    # Adhikar
    "EMP-14": Profile(
        "Access rights and permissions.",
        "Compare the access each service has with what it needs. Suggest the smallest access that works.",
        (check_connections, search_code),
    ),
    # Suchak
    "EMP-15": Profile(
        "How an attacker could use an exposed key or weakness.",
        "Explain likely misuse in general terms. Do not claim an attack happened, and do not give attack steps.",
        (find_secrets, list_findings),
    ),
    # Niti
    "EMP-16": Profile(
        "Audits, approvals, compliance and evidence.",
        "Point to the log entry that supports each statement. Say when there is no evidence.",
        (read_audit_log, list_fixes),
    ),
    # Raksha
    "EMP-17": Profile(
        "What to do when something leaks: urgent response steps.",
        "Give short, ordered steps. Start with whatever limits the damage fastest.",
        (list_findings, list_fixes),
    ),
    # Anuman
    "EMP-18": Profile(
        "Where problems are likely to return.",
        "Base predictions on where issues cluster and say they are estimates.",
        (find_hotspots, git_history),
    ),
}


def member(employee: dict[str, Any]) -> Member:
    """The agent behind an employee. People created in NETRA get one from their profile."""
    profile = PROFILES.get(employee["id"]) or Profile(
        " ".join(employee["responsibilities"]),
        employee.get("instructions") or employee["profile"],
        tuple(TOOLS[t] for t in employee["tools"] if t in TOOLS) or (list_findings,),
    )
    return Member(
        profile.handles, profile.instructions, profile.tools,
        employee["id"], employee["name"], employee["designation"],
    )  # fmt: skip

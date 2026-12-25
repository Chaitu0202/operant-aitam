"""Drafts a profile for a new AI employee. A person reviews it before the employee joins."""

from typing import Any, Literal

from google.adk.agents import LlmAgent
from google.adk.models import BaseLlm
from pydantic import BaseModel

from app.agents.model import GEMINI
from app.agents.runtime import QUICK, run_agent
from app.agents.tools import TOOLS
from app.scanning.masking import mask_message


class Draft(BaseModel):
    name: str
    designation: str
    department: Literal[
        "Repository Security", "Secret Intelligence", "Code Analysis", "Risk Investigation",
        "Exposure Intelligence", "Remediation", "Security Monitoring", "Cloud and Infrastructure Security",
        "Compliance and Incident Response", "Executive Intelligence",
    ]  # fmt: skip
    profile: str
    responsibilities: list[str]
    skills: list[str]
    tools: list[str]
    permissions: list[str]
    reportingTo: str
    schedule: str
    escalationRule: str
    instructions: str


def _instruction() -> str:
    tools = "\n".join(f"{t.name}: {t.description}" for t in TOOLS.values())
    return f"""You write profiles for new AI employees on the NETRA security team, from a job description.
Choose only the tools the job needs, from this list, by name:
{tools}
Employees can read, analyse and suggest. Never give admin, wildcard or delete permissions, and always require a person to approve changes.
Use plain language. instructions is guidance for how the employee should work."""


async def draft_employee(description: str, model: BaseLlm = GEMINI) -> dict[str, Any]:
    agent = LlmAgent(
        name="employee_factory", model=model, instruction=lambda _ctx: _instruction(),
        output_schema=Draft, output_key="draft", generate_content_config=QUICK,
    )  # fmt: skip
    outcome = await run_agent(agent, mask_message(description), {})
    draft = Draft.model_validate(outcome.state["draft"]).model_dump()
    draft["tools"] = [t for t in draft["tools"] if t in TOOLS] or ["list_findings"]
    return draft

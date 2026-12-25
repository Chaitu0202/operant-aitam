"""Runs an ADK agent once and returns what it produced."""

from dataclasses import dataclass, field
from typing import Any

from google.adk.agents import BaseAgent
from google.adk.runners import InMemoryRunner
from google.genai import types

from app.agents.tools.base import using_workspace

#: Short answers do not need long thinking, and people are waiting.
QUICK = types.GenerateContentConfig(
    thinking_config=types.ThinkingConfig(thinking_level=types.ThinkingLevel.LOW)
)


@dataclass
class Outcome:
    text: str = ""
    model: str = ""
    state: dict[str, Any] = field(default_factory=dict)


async def run_agent(agent: BaseAgent, message: str, workspace: dict[str, Any]) -> Outcome:
    """Each run gets its own session, so one question never sees another one's data."""
    outcome = Outcome()
    with using_workspace(workspace):
        runner = InMemoryRunner(agent=agent, app_name="netra")
        session = await runner.session_service.create_session(app_name="netra", user_id="administrator")
        new_message = types.Content(role="user", parts=[types.Part(text=message)])
        async for event in runner.run_async(
            user_id="administrator", session_id=session.id, new_message=new_message
        ):
            outcome.state.update(event.actions.state_delta)
            outcome.model = (event.custom_metadata or {}).get("model", outcome.model)
            if event.is_final_response() and event.content and event.content.parts:
                outcome.text = "".join(p.text or "" for p in event.content.parts if not p.thought)
    return outcome

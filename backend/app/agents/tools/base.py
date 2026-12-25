"""How a Python function becomes a tool an agent can use."""

import inspect
from collections.abc import Callable, Iterator
from contextlib import contextmanager
from contextvars import ContextVar
from typing import Any

from google.adk.tools.function_tool import FunctionTool

Json = dict[str, Any]

_workspace: ContextVar[Json] = ContextVar("workspace")

#: Every tool by name, filled in by the @agent_tool decorator.
TOOLS: dict[str, "AgentTool"] = {}


@contextmanager
def using_workspace(state: Json) -> Iterator[None]:
    """Lets tools read this workspace while a question is being answered."""
    token = _workspace.set(state)
    try:
        yield
    finally:
        _workspace.reset(token)


def workspace() -> Json:
    return _workspace.get()


class AgentTool(FunctionTool):
    """An ADK tool with a label for the progress panel, such as "Checked the git history"."""

    def __init__(self, func: Callable[..., Json], label: str) -> None:
        super().__init__(func)
        self.label = label
        self.inputs = frozenset(inspect.signature(func).parameters)

    def use(self, given: Json | None = None) -> Json:
        """Runs the tool. Input it does not know, or that is not text, is ignored."""
        known = {k: v for k, v in (given or {}).items() if k in self.inputs and isinstance(v, str)}
        return self.func(**known)


def agent_tool(label: str) -> Callable[[Callable[..., Json]], AgentTool]:
    """Declares a tool. The docstring tells the model when to use it."""

    def declare(func: Callable[..., Json]) -> AgentTool:
        TOOLS[func.__name__] = AgentTool(func, label)
        return TOOLS[func.__name__]

    return declare


def result(summary: str, data: Any, finding_ids: list[str] | None = None) -> Json:
    """`summary` is one plain sentence for people. `data` is for the model, with key values hidden."""
    return {"summary": summary, "data": data, "findingIds": finding_ids or []}

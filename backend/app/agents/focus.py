"""Keeps an answer about one repository free of facts about the others."""

import re
from typing import Any

Json = dict[str, Any]


def focus_on(state: Json, text: str) -> Json:
    """The workspace with only the connected repository named in the text, or all of it when none is named."""
    for repo in state["repositories"]:
        names = {repo["name"], repo["name"].split("/")[-1]}
        if "source" in repo and any(re.search(rf"(?<!\w){re.escape(n)}(?!\w)", text, re.IGNORECASE) for n in names):
            findings = [f for f in state["findings"] if f["repository"] == repo["name"]]
            ids = {f["id"] for f in findings}
            return {
                **state,
                "repositories": [repo],
                "findings": findings,
                "remediations": [r for r in state["remediations"] if r["findingId"] in ids],
            }
    return state

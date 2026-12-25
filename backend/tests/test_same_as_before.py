"""The Python backend must answer exactly as the Node backend it replaced.

fixtures/api.json holds the old server's real answers to the same requests, in order.
"""

import json
import re
from typing import Any

from conftest import load_fixture

from app.scanning.masking import mask_file_text, mask_message


def _steady(value: Any) -> Any:
    """Replaces what differs on every run: dates, times, generated numbers and durations."""
    text = json.dumps(value, ensure_ascii=False, sort_keys=True)
    for pattern, steady in (
        (r"\d{4}-\d\d-\d\dT[\d:.]+Z", "ISO"),
        (r"\d{4}-\d\d-\d\d \d\d:\d\d(:\d\d)?", "STAMP"),
        (r'"\d\d:\d\d"', '"TIME"'),
        (r"aud-\d{13}-\d+", "aud-N"),
        (r"-\d{13}", "-N"),
        (r'"durationMs": \d+', '"durationMs": 0'),
        (r"INV-\d{4}", "INV-YEAR"),
    ):
        text = re.sub(pattern, steady, text)
    return json.loads(text)


def _differences(old: Any, new: Any, place: str = "") -> list[str]:
    if isinstance(old, dict) and isinstance(new, dict):
        return [d for k in old.keys() | new.keys() for d in _differences(old.get(k), new.get(k), f"{place}.{k}")]
    if isinstance(old, list) and isinstance(new, list) and len(old) == len(new):
        return [d for i, (a, b) in enumerate(zip(old, new, strict=True)) for d in _differences(a, b, f"{place}[{i}]")]
    return [] if old == new else [f"{place}: {old!r} became {new!r}"]


# The old server could not tell the language when an upload did not name it. Now x.py gets a real fix.
IMPROVED = "'Manual change needed: remove this value and load AWS_ACCESS_KEY_ID from your secret manager.'" \
    " became 'k = os.environ[\"AWS_ACCESS_KEY_ID\"]'"


def test_every_recorded_answer_is_the_same(client: Any) -> None:
    problems: list[str] = []
    for step in load_fixture("api.json"):
        if step["url"] == "/api/voice/status":
            continue  # Depends on which keys are set.
        if "/api/connectors/" in step["url"]:
            continue  # The old server only pretended to connect services.
        response = client.request(step["method"], step["url"], json=step["body"])
        name = f"{step['method']} {step['url']}"
        if response.status_code != step["status"]:
            problems.append(f"{name}: {step['status']} became {response.status_code}")
        answer = response.json()
        for state in (step["response"], answer):
            state = state.get("state", state)
            state.pop("connectors", None)
            if "auditLogs" in state:
                state["auditLogs"] = [e for e in state["auditLogs"] if not e["action"].startswith("Connector")]
        if "state" not in step["response"]:
            answer.pop("state", None)
        problems += _differences(_steady(step["response"]), _steady(answer), name)
    problems = [p for p in problems if IMPROVED not in p]
    assert not problems, "\n".join(problems[:40])


def test_masking_is_the_same() -> None:
    recorded = load_fixture("masking.json")
    for text, expected in recorded["messages"]:
        assert mask_message(text) == expected
    for path, text, expected in recorded["files"]:
        assert mask_file_text(path, text) == expected

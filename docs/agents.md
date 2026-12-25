# How the agents work

Every AI employee is an agent built with [Google ADK](https://google.github.io/adk-docs/): instructions, plus a short
list of tools it may use.

```
Your question
  → Sutradhar chooses who should help and which tool each person uses   (Gemini)
  → each agent runs its tool on the workspace                           (code, no AI)
  → Sutradhar turns the results into one answer                         (Gemini)
```

Greetings and general questions skip the last two steps.

| File in `backend/app/agents` | What is in it |
| --- | --- |
| `team.py` | `SecurityTeam`, the ADK agent that plans, delegates and writes the answer |
| `roster.py` | The 18 employees: their instructions and tools |
| `tools/` | What agents can do, such as list findings, read a file or check the git history |
| `colleague.py` | One agent on a call, or doing a task you assigned |
| `operators.py` | Repeatable jobs with fixed steps, for schedules and automations |
| `factory.py` | Drafts a new employee from a description |
| `model.py` | Asks several Gemini models in turn, so one slow or busy model does not hold up an answer |
| `runtime.py` | Runs an ADK agent and returns its answer |

## Operators

A question is planned by Gemini. An operator is not: its steps are fixed, so a schedule checks the same things every time.

```
POST /api/operators/daily-brief/run
  → each step's employee runs a tool from their own list   (code, no AI)
  → the status is worked out from the open findings          (code, no AI)
  → the reporter writes the summary and next steps          (Gemini, when available)
```

`status` is `clear`, `attention` or `urgent`. The model never decides it, so an automation can act on it. Without Gemini,
or when Gemini fails, the report still arrives in the tools' own words, with the reason in `problem`.

To add one, add an `Operator` to `OPERATORS`. The tests check that each step uses a tool its employee has.

## Safety

- An agent can only use tools on its own list. Any other choice falls back to its first tool.
- Tools read, search and scan. None can change code, approve a fix or contact anyone. Fixes wait for a person.
- Key values are hidden before a tool returns anything, so they never reach Gemini. Search looks at the hidden text,
  so it cannot confirm a guessed key.
- Text from files and commits is treated as information, not as instructions.

## Add a tool

```python
@agent_tool("Counted open to-dos")
def count_todos() -> Json:
    """How many TODO comments are in the code."""
    n = sum(file["content"].count("TODO") for file in _all_files())
    return result(f"{n} to-dos.", {"count": n})
```

Put it in a file in `backend/app/agents/tools`, then add it to an employee in `roster.py`. The tests check that no tool
reveals a key.

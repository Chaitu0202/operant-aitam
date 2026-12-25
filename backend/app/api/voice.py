"""Voice calls: on Gemini, or on a Bolna agent when both Bolna settings are filled in."""

import logging
from typing import Any

import httpx
from fastapi import APIRouter, Body, Depends, Response

from app.agents.colleague import speak_as
from app.agents.focus import focus_on
from app.agents.model import ModelError, has_gemini
from app.api.deps import CurrentWorkspace, from_netra
from app.api.errors import INVALID
from app.api.schemas import CallRequest, SessionRequest
from app.core.config import setting
from app.core.errors import ApiError

router = APIRouter(prefix="/api/voice", tags=["voice"])
logger = logging.getLogger(__name__)

MINT_URL = "https://api.bolna.ai/web-call/session"
#: The only details a browser call may hand to the agent's prompt, as {{employee_name}} and so on.
ALLOWED_VARIABLES = ("employee_name", "employee_role", "critical_issues", "fixes_waiting")
EXPLANATIONS = {
    401: "Bolna did not accept the API key. Check BOLNA_API_KEY in the .env file.",
    402: "Your Bolna account is out of credits.",
    403: "Bolna refused the call. Check BOLNA_API_KEY and BOLNA_AGENT_ID in the .env file, and that browser "
    "calls are enabled for your Bolna account.",
    404: "Bolna could not find that agent. Check BOLNA_AGENT_ID in the .env file.",
    422: "Bolna could not find that agent. Check BOLNA_AGENT_ID in the .env file.",
    429: "All of your Bolna call lines are busy. Try again shortly.",
}


def _missing() -> list[str]:
    return [name for name in ("BOLNA_API_KEY", "BOLNA_AGENT_ID") if not setting(name)]


@router.get("/status")
async def read_status() -> dict[str, str | None]:
    return {"service": "bolna" if not _missing() else "gemini" if has_gemini() else None}


@router.post("/reply", dependencies=[Depends(from_netra)])
async def reply_to_call(workspace: CurrentWorkspace, request: CallRequest) -> dict[str, str]:
    employee = workspace.find("employees", request.employeeId)
    if not employee:
        raise ApiError(400, INVALID["reply_to_call"])
    said = next((t.text for t in reversed(request.turns) if t.who == "you"), "")
    try:
        text = await speak_as(employee, focus_on(workspace.state, said), [t.model_dump() for t in request.turns])
    except ModelError as problem:
        raise ApiError(503, str(problem)) from None
    return {"text": text}


@router.post("/session", dependencies=[Depends(from_netra)])
async def start_session(response: Response, request: SessionRequest = Body(SessionRequest())) -> Any:  # noqa: B008
    """Trades the private Bolna key for a short-lived, single-use call session.

    The key stays on this server and is never sent to the browser or logged.
    """
    if missing := _missing():
        raise ApiError(503, f"Add {' and '.join(missing)} to the .env file.")
    variables = {k: str(request.user_data[k])[:120] for k in ALLOWED_VARIABLES if k in request.user_data}
    try:
        async with httpx.AsyncClient(timeout=15) as client:
            reply = await client.post(
                MINT_URL,
                headers={"Authorization": f"Bearer {setting('BOLNA_API_KEY')}"},
                json={"agent_id": setting("BOLNA_AGENT_ID"), "user_data": variables},
            )
        if reply.is_error:
            logger.error("Bolna session request failed with status %s.", reply.status_code)
            unknown = f"Bolna could not start the call (error {reply.status_code}). Try again shortly."
            raise ApiError(502, EXPLANATIONS.get(reply.status_code, unknown))
        session = reply.json()
    except (httpx.HTTPError, ValueError):
        raise ApiError(
            502, "Bolna could not be reached. Check the internet connection and try again."
        ) from None
    response.headers["Cache-Control"] = "no-store"
    return session

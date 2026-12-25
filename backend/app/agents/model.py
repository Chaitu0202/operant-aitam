"""The Gemini model every agent uses."""

import asyncio
import json
import logging
import time
from collections.abc import AsyncGenerator
from typing import override

from google.adk.models import BaseLlm, Gemini, LlmCapabilities, LlmRequest, LlmResponse
from google.genai.errors import APIError

from app.core.config import setting

logger = logging.getLogger(__name__)

#: Fastest first. The next one joins in when a model fails or is slow, and the first good answer wins.
MODELS = ["gemini-flash-lite-latest", "gemini-3.1-flash-lite", "gemini-3-flash-preview", "gemini-helium",
          "gemini-flash-latest"]  # fmt: skip
PATIENCE = 5
TIME_LIMIT = 45
REMEMBER_FOR = 600


class ModelError(Exception):
    """Something went wrong with Gemini. The message is written for the person using NETRA."""


class _Incomplete(Exception):
    pass


def has_gemini() -> bool:
    return bool(setting("GEMINI_API_KEY"))


def explain(error: BaseException | None) -> str:
    """A plain explanation that never includes the key."""
    if isinstance(error, _Incomplete):
        return "Gemini sent an incomplete answer. Try again."
    if isinstance(error, TimeoutError):
        return "Gemini took too long to answer. Try again."
    if not isinstance(error, APIError):
        return "Gemini could not be reached. Check the internet connection and try again."
    if _key_refused(error):
        return "Google did not accept the Gemini key. Check GEMINI_API_KEY in the .env file."
    if error.code == 429:
        return "The Gemini key has reached its usage limit. Wait a minute and try again."
    if error.code == 404:
        return (
            "None of the Gemini models NETRA knows are available for this key. "
            "Set GEMINI_MODEL in the .env file."
        )
    if error.code >= 500:
        return "Gemini is busy right now. Try again in a moment."
    return f"Gemini could not answer (error {error.code}). Try again."


def _key_refused(error: BaseException) -> bool:
    if not isinstance(error, APIError):
        return False
    message = (error.message or "").lower()
    return error.code in (401, 403) or "api key" in message or "api_key" in message


class FastestGemini(BaseLlm):
    """Asks several Gemini models when needed and returns the first good answer."""

    model: str = "fastest-gemini"

    _remembered: tuple[str, str, float] = ("", "", 0.0)

    @property
    @override
    def capabilities(self) -> LlmCapabilities:
        return LlmCapabilities(output_schema_and_tools=True)

    def _order(self, key: str) -> list[str]:
        known_key, known, until = self._remembered
        recent = known if known_key == key and time.monotonic() < until else ""
        return list(dict.fromkeys(m for m in (setting("GEMINI_MODEL"), recent, *MODELS) if m))

    @override
    async def generate_content_async(
        self, llm_request: LlmRequest, stream: bool = False
    ) -> AsyncGenerator[LlmResponse, None]:
        key = setting("GEMINI_API_KEY")
        if not key:
            raise ModelError(
                "AI answers need a Gemini key. Add GEMINI_API_KEY to the .env file, save it and try again."
            )
        try:
            async with asyncio.timeout(TIME_LIMIT):
                model, reply = await self._race(key, llm_request)
        except Exception as error:
            logger.error("Gemini request failed (%s).", getattr(error, "code", type(error).__name__))
            raise ModelError(explain(error)) from None
        self._remembered = (key, model, time.monotonic() + REMEMBER_FOR)
        reply.custom_metadata = {**(reply.custom_metadata or {}), "model": model}
        yield reply

    async def _race(self, key: str, request: LlmRequest) -> tuple[str, LlmResponse]:
        waiting = self._order(key)
        running: dict[asyncio.Task[LlmResponse], str] = {}
        failure: BaseException | None = None
        try:
            while waiting or running:
                if waiting:
                    model = waiting.pop(0)
                    running[asyncio.create_task(self._ask(key, model, request))] = model
                done, _ = await asyncio.wait(
                    running, timeout=PATIENCE if waiting else None, return_when=asyncio.FIRST_COMPLETED
                )
                for task in done:
                    model = running.pop(task)
                    error = task.exception()
                    if error is None:
                        return model, task.result()
                    if _key_refused(error):
                        raise error
                    # A missing model says less than any other problem, so it never hides one.
                    if failure is None or getattr(error, "code", None) != 404:
                        failure = error
            raise failure or _Incomplete
        finally:
            for task in running:
                task.cancel()

    async def _ask(self, key: str, model: str, request: LlmRequest) -> LlmResponse:
        llm = Gemini(model=model, client_kwargs={"api_key": key, "enterprise": False})
        # Each model gets its own copy, because ADK fills in details on the request it sends.
        own = request.model_copy(
            update={
                "model": model,
                "contents": list(request.contents),
                "config": request.config.model_copy(deep=False),
            }
        )
        replies = [reply async for reply in llm.generate_content_async(own, stream=False)]
        reply = replies[-1] if replies else None
        parts = reply.content.parts if reply and reply.content and reply.content.parts else []
        text = "".join(p.text or "" for p in parts if not p.thought).strip()
        if reply is None or not (text or any(p.function_call for p in parts)):
            raise _Incomplete
        if text and request.config.response_schema:
            try:
                json.loads(text)
            except ValueError:
                raise _Incomplete from None
        return reply


GEMINI = FastestGemini()

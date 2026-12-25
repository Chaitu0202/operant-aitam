"""Turns every problem into {"error": "a plain sentence"}."""

import logging

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from app.core.errors import ApiError

logger = logging.getLogger(__name__)

#: What to say when a request is not valid, by route name.
INVALID = {
    "analyze_scan": "Invalid scan request payload.",
    "orchestrate": "Please enter a valid command.",
    "decide_fix": "Invalid decision payload.",
    "draft_employee": "Provide a job description of at least 10 characters.",
    "publish_employee": "Incomplete employee configuration.",
    "assign_task": "Task description is required.",
    "reply_to_call": "That call could not be understood. Start it again.",
}


def add_error_handlers(app: FastAPI) -> None:
    @app.exception_handler(ApiError)
    async def api_error(_request: Request, error: ApiError) -> JSONResponse:
        return JSONResponse({"error": error.message}, error.status)

    @app.exception_handler(RequestValidationError)
    async def invalid(request: Request, _error: RequestValidationError) -> JSONResponse:
        route = request.scope.get("route")
        return JSONResponse({"error": INVALID.get(getattr(route, "name", ""), "That request is not valid.")}, 400)

    @app.exception_handler(Exception)
    async def unexpected(_request: Request, error: Exception) -> JSONResponse:
        logger.error("Unexpected %s.", type(error).__name__, exc_info=error)
        return JSONResponse({"error": "Something went wrong in NETRA. Try again."}, 500)

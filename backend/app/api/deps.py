"""Things routes need from the app or the request."""

from typing import Annotated
from urllib.parse import urlsplit

from fastapi import Depends, Request

from app.core.errors import ApiError
from app.services.workspace import Workspace


def _workspace(request: Request) -> Workspace:
    return request.app.state.workspace


CurrentWorkspace = Annotated[Workspace, Depends(_workspace)]


def from_netra(request: Request) -> None:
    """Calls use paid or limited services, so other websites open in the same browser must not start them."""
    origin = request.headers.get("origin")
    if origin and urlsplit(origin).netloc != request.headers.get("host"):
        raise ApiError(403, "Calls can only be started from NETRA.")

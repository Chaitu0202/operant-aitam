"""Who may use NETRA.

NETRA listens on this computer only unless HOST says otherwise. Opening it to a network requires
NETRA_PASSWORD, because uploaded code and scan results would be reachable. NETRA_VIEWER_PASSWORD
adds a second, read-only role. NETRA_PUBLIC=yes is the one exception, for a public demo: without a
password, everyone with the link can then see and change everything.
"""

import base64
import binascii
import hmac
import re

from starlette.datastructures import Headers
from starlette.responses import JSONResponse
from starlette.types import ASGIApp, Receive, Scope, Send

from app.core.config import setting
from app.core.protection import FailedAttempts

LOOPBACK = {"localhost", "127.0.0.1", "::1", "[::1]"}
MAX_BODY = 4 * 1024 * 1024
#: Monitoring calls these without a password. They reveal nothing about the workspace.
OPEN_PATHS = {"/api/health", "/api/ready"}


def is_public() -> bool:
    return setting("NETRA_PUBLIC").lower() == "yes"


def read_host() -> str:
    host = setting("HOST") or "127.0.0.1"
    if host not in LOOPBACK and not setting("NETRA_PASSWORD") and not is_public():
        raise RuntimeError(
            f"HOST={host} opens NETRA to the network. Set NETRA_PASSWORD as well, or remove HOST."
        )
    return host


def _supplied_password(authorization: str) -> str:
    scheme, _, encoded = authorization.partition(" ")
    if scheme.lower() != "basic":
        return ""
    try:
        return base64.b64decode(encoded).decode().partition(":")[2]
    except (binascii.Error, UnicodeDecodeError):
        return ""


def role_of(authorization: str) -> str | None:
    """administrator, viewer, or None when the password is wrong."""
    password, viewer = setting("NETRA_PASSWORD"), setting("NETRA_VIEWER_PASSWORD")
    if not password:
        return "administrator"
    supplied = _supplied_password(authorization).encode()
    if hmac.compare_digest(supplied, password.encode()):
        return "administrator"
    if viewer and hmac.compare_digest(supplied, viewer.encode()):
        return "viewer"
    return None


class AccessMiddleware:
    def __init__(self, app: ASGIApp, host: str) -> None:
        self.app = app
        self.local_only = host in LOOPBACK
        self.attempts = FailedAttempts()

    def _refusal(self, scope: Scope) -> JSONResponse | None:
        headers = Headers(scope=scope)
        # Stops other websites from reaching the local server through a domain pointed at this computer.
        if self.local_only and re.sub(r":\d+$", "", headers.get("host", "")) not in LOOPBACK:
            return JSONResponse({"error": "NETRA only accepts requests for localhost."}, 403)
        address = (scope.get("client") or ("unknown",))[0]
        if self.attempts.blocked(address):
            wait = {"Retry-After": str(int(self.attempts.window))}
            return JSONResponse({"error": "Too many wrong passwords. Try again in one minute."}, 429, wait)
        role = role_of(headers.get("authorization", ""))
        if role is None:
            # Browsers ask without a password first. Only a wrong one counts.
            if "authorization" in headers:
                self.attempts.failed(address)
            challenge = {"WWW-Authenticate": 'Basic realm="NETRA", charset="UTF-8"'}
            return JSONResponse({"error": "Password required."}, 401, challenge)
        if role == "viewer" and scope["method"] not in ("GET", "HEAD"):
            return JSONResponse(
                {"error": "Your access is read-only. Ask an administrator to do this."}, 403
            )
        size = headers.get("content-length", "0")
        # A request without a stated size cannot be checked up front, so it is refused as well.
        if not size.isdigit() or int(size) > MAX_BODY or "transfer-encoding" in headers:
            return JSONResponse({"error": "That is too large. Send less than 4 MB at a time."}, 413)
        return None

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        checked = scope["type"] == "http" and scope["path"] not in OPEN_PATHS
        if checked and (refusal := self._refusal(scope)):
            await refusal(scope, receive, send)
            return
        await self.app(scope, receive, send)

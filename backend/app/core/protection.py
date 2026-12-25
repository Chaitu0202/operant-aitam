"""Protection every response and every sign-in gets."""

import time
from collections import deque

from starlette.datastructures import MutableHeaders
from starlette.types import ASGIApp, Message, Receive, Scope, Send

HEADERS = {
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Permissions-Policy": "camera=(), geolocation=(), microphone=(self)",
    "Content-Security-Policy": "frame-ancestors 'none'; base-uri 'self'; object-src 'none'",
}


class SecurityHeadersMiddleware:
    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        async def send_protected(message: Message) -> None:
            if message["type"] == "http.response.start":
                headers = MutableHeaders(scope=message)
                for name, value in HEADERS.items():
                    headers.setdefault(name, value)
            await send(message)

        await self.app(scope, receive, send_protected if scope["type"] == "http" else send)


class FailedAttempts:
    """Slows down password guessing: after `limit` wrong passwords in a window, that address has to wait."""

    def __init__(self, limit: int = 10, window: float = 60, most_addresses: int = 10_000) -> None:
        self.limit, self.window, self.most_addresses = limit, window, most_addresses
        self._failures: dict[str, deque[float]] = {}

    def _recent(self, address: str) -> deque[float]:
        failures = self._failures.get(address, deque())
        while failures and time.monotonic() - failures[0] > self.window:
            failures.popleft()
        if not failures:
            self._failures.pop(address, None)
        return failures

    def blocked(self, address: str) -> bool:
        return len(self._recent(address)) >= self.limit

    def failed(self, address: str) -> None:
        failures = self._recent(address)
        failures.append(time.monotonic())
        if address not in self._failures and len(self._failures) >= self.most_addresses:
            # Memory stays bounded: the address that was added first is forgotten.
            self._failures.pop(next(iter(self._failures)))
        self._failures[address] = failures

"""The workspace: everything NETRA knows, and how it is saved."""

import asyncio
import random
from collections.abc import Awaitable, Callable
from functools import lru_cache
from typing import Any

from starlette.concurrency import run_in_threadpool

from app.core.clock import clock_stamp, millis
from app.core.errors import ApiError
from app.integrations.registry import missing_settings, refreshed
from app.scanning.masking import mask_file_text
from app.seed import sample_workspace
from app.storage.database import WorkspaceStore

Json = dict[str, Any]
#: How many audit entries the app shows.
AUDIT_LIMIT = 80
# The state is sent often, and files rarely change.
_masked = lru_cache(maxsize=2048)(mask_file_text)


class Workspace:
    """One workspace, held in memory by a single server process and saved after every change."""

    def __init__(self, state: Json, store: WorkspaceStore | None = None) -> None:
        self.state = state
        self._store = store
        self._saving = asyncio.Lock()
        #: Held while a repository is downloaded, so the same one is never added twice.
        self.syncing = asyncio.Lock()
        #: Called with the new findings after every scan.
        self.on_new_findings: Callable[[Workspace, str, list[Json]], Awaitable[None]] | None = None
        #: Alerts being sent. Kept here because Python may otherwise drop a running task.
        self.sending: set[asyncio.Task[None]] = set()

    @classmethod
    def open(cls) -> "Workspace":
        store = WorkspaceStore.from_settings()
        saved = store.load() if store else None
        return cls(refreshed(saved) if saved else sample_workspace(), store)

    async def alert(self, name: str, findings: list[Json]) -> None:
        if self.on_new_findings:
            await self.on_new_findings(self, name, findings)

    async def ready(self) -> bool:
        return not self._store or await run_in_threadpool(self._store.answers)

    async def save(self) -> None:
        if self._store:
            async with self._saving:
                await run_in_threadpool(self._store.save, self.state)

    def find(self, collection: str, item_id: str | None) -> Json | None:
        return next((item for item in self.state[collection] if item["id"] == item_id), None)

    def get(self, collection: str, item_id: str, missing: str) -> Json:
        if item := self.find(collection, item_id):
            return item
        raise ApiError(404, missing)

    def audit(self, *, actor: str, actor_type: str, action: str, target: str, outcome: str, detail: str) -> None:
        entry = {
            "id": f"aud-{millis()}-{random.randrange(1000)}",
            "timestamp": clock_stamp(),
            "actor": actor,
            "actorType": actor_type,
            "action": action,
            "target": target,
            "outcome": outcome,
            "detail": detail,
        }
        self.state["auditLogs"].insert(0, entry)
        del self.state["auditLogs"][AUDIT_LIMIT:]

    def audit_admin(self, action: str, target: str, outcome: str, detail: str) -> None:
        self.audit(
            actor="Administrator", actor_type="administrator", action=action, target=target,
            outcome=outcome, detail=detail,
        )  # fmt: skip

    def public(self) -> Json:
        """The state as it may leave the server: file contents are masked, never raw."""
        return {
            **self.state,
            "connectors": [{**c, "missing": missing_settings(c["id"])} for c in self.state["connectors"]],
            "repositories": [
                {
                    **repo,
                    "files": [{**f, "content": _masked(f["path"], f["content"])} for f in repo["files"]],
                }
                for repo in self.state["repositories"]
            ],
        }

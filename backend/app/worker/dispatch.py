"""Chooses where a scan runs: on a Celery worker, or in a thread of this server."""

import json
from typing import Any

from celery.exceptions import TimeoutError as NoAnswer
from kombu.exceptions import OperationalError
from starlette.concurrency import run_in_threadpool

from app.core.config import setting
from app.core.errors import ApiError
from app.scanning.scanner import scan_repository
from app.storage.vault import FileVault

Json = dict[str, Any]
WAIT = 120


def _scan_on_worker(repo: Json) -> Json:
    from app.worker.tasks import scan_sealed_repository

    sealed = FileVault.from_settings().encrypt(json.dumps(repo))
    try:
        return scan_sealed_repository.apply_async((sealed,), retry=False).get(timeout=WAIT)
    except (NoAnswer, OperationalError):
        raise ApiError(503, "The scan worker did not answer. Check that Redis and the worker are running.") from None


async def scan(repo: Json) -> Json:
    return await run_in_threadpool(_scan_on_worker if setting("REDIS_URL") else scan_repository, repo)

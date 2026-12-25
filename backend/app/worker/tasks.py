"""Work the queue can do."""

import json
from typing import Any

from app.scanning.scanner import scan_repository
from app.storage.vault import FileVault
from app.worker.celery_app import celery_app


@celery_app.task(name="netra.scan")
def scan_sealed_repository(sealed: str) -> dict[str, Any]:
    """Files travel through the queue encrypted. The results only contain masked values."""
    return scan_repository(json.loads(FileVault.from_settings().decrypt(sealed)))

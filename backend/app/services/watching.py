"""Keeps connected repositories and services up to date in the background."""

import asyncio
import logging

from app.core.config import setting
from app.services.connectors import check_due_services
from app.services.repositories import check_for_changes
from app.services.workspace import Workspace

logger = logging.getLogger(__name__)


async def keep_checking(workspace: Workspace) -> None:
    while True:
        minutes = setting("NETRA_CHECK_MINUTES")
        await asyncio.sleep(60 * max(1, int(minutes) if minutes.isdigit() else 5))
        try:
            await check_for_changes(workspace)
            await check_due_services(workspace)
        except Exception:
            # One bad round must not stop the next one.
            logger.exception("Connected services could not be checked.")

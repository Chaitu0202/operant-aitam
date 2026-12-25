"""Settings from the .env file and the environment."""

import os
from pathlib import Path

from dotenv import dotenv_values

BACKEND = Path(__file__).resolve().parents[2]
PROJECT = BACKEND.parent
ENV_FILE = PROJECT / ".env"
FRONTEND_DIST = PROJECT / "frontend" / "dist"


def setting(name: str) -> str:
    """Reads a setting straight from .env, so a saved change works without a restart."""
    values = dotenv_values(ENV_FILE, interpolate=False) if ENV_FILE.is_file() else {}
    value = (values.get(name) or os.environ.get(name) or "").strip()
    return "" if value.startswith("MY_") else value

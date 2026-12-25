import json
from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient

from app.core import config
from app.integrations.registry import CHANNELS, SERVICES
from app.main import create_app
from app.seed import sample_workspace

FIXTURES = Path(__file__).parent / "fixtures"


def load_fixture(name: str) -> Any:
    """Key-like text is stored split with "<>", so the project holds nothing that looks like a real key."""
    return json.loads((FIXTURES / name).read_text(encoding="utf-8").replace("<>", ""))


@pytest.fixture(autouse=True)
def clean_settings(monkeypatch: pytest.MonkeyPatch, tmp_path: Path) -> None:
    """Tests never read the real .env file."""
    monkeypatch.setattr(config, "ENV_FILE", tmp_path / ".env")
    for name in ("GEMINI_API_KEY", "GEMINI_MODEL", "BOLNA_API_KEY", "BOLNA_AGENT_ID", "HOST", "DATABASE_URL",
                 "REDIS_URL", "NETRA_PASSWORD", "NETRA_VIEWER_PASSWORD", "NETRA_ENGINES",
                 "NETRA_STORAGE_KEY", "NETRA_STORAGE_DIR"):  # fmt: skip
        monkeypatch.delenv(name, raising=False)
    for connection in (*SERVICES.values(), *CHANNELS.values()):
        for name in (*connection.settings, *connection.optional):
            monkeypatch.delenv(name, raising=False)


@pytest.fixture
def workspace() -> dict[str, Any]:
    return sample_workspace()


@pytest.fixture
def client() -> Any:
    with TestClient(create_app(), base_url="http://localhost") as test_client:
        yield test_client

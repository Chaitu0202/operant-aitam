"""Saves and loads the workspace in PostgreSQL (or any database SQLAlchemy supports)."""

from typing import Any

from sqlalchemy import Engine, create_engine, select, text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.core.config import setting
from app.storage.models import AuditRow, WorkspaceRow
from app.storage.vault import FileVault

Json = dict[str, Any]
WORKSPACE_ID = "default"


def database_url() -> str:
    """Accepts the common postgres:// form and uses the installed driver."""
    url = setting("DATABASE_URL")
    for prefix in ("postgres://", "postgresql://"):
        if url.startswith(prefix):
            return "postgresql+psycopg://" + url.removeprefix(prefix)
    return url


class WorkspaceStore:
    def __init__(self, engine: Engine, vault: FileVault) -> None:
        self._engine = engine
        self._vault = vault

    @classmethod
    def from_settings(cls) -> "WorkspaceStore | None":
        """None when no database is set up. The workspace then lives in memory until NETRA stops."""
        url = database_url()
        return cls(create_engine(url, pool_pre_ping=True), FileVault.from_settings()) if url else None

    def _each_file(self, state: Json, change: Any) -> Json:
        return {
            **state,
            "repositories": [
                {**repo, "files": [change(file) for file in repo["files"]]} for repo in state["repositories"]
            ],
        }

    def _sealed(self, file: Json) -> Json:
        rest = {k: v for k, v in file.items() if k != "content"}
        return {**rest, "contentKey": self._vault.put(file["content"])}

    def _opened(self, file: Json) -> Json:
        rest = {k: v for k, v in file.items() if k != "contentKey"}
        return {**rest, "content": self._vault.get(file["contentKey"])}

    def answers(self) -> bool:
        try:
            with self._engine.connect() as connection:
                connection.execute(text("SELECT 1"))
        except SQLAlchemyError:
            return False
        return True

    def load(self) -> Json | None:
        with Session(self._engine) as session:
            row = session.get(WorkspaceRow, WORKSPACE_ID)
            return self._each_file(row.document, self._opened) if row else None

    def save(self, state: Json) -> None:
        document = self._each_file(state, self._sealed)
        with Session(self._engine) as session, session.begin():
            if row := session.get(WorkspaceRow, WORKSPACE_ID, with_for_update=True):
                row.document = document
            else:
                session.add(WorkspaceRow(id=WORKSPACE_ID, document=document))
            ids = [entry["id"] for entry in state["auditLogs"]]
            known = set(session.scalars(select(AuditRow.id).where(AuditRow.id.in_(ids))))
            session.add_all(
                AuditRow(id=e["id"], entry=e) for e in state["auditLogs"] if e["id"] not in known
            )

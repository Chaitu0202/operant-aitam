"""Creates the NETRA web app: the API, and the built frontend."""

import asyncio
import logging
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import FileResponse, HTMLResponse
from fastapi.staticfiles import StaticFiles

from app.api import operators, voice, workspace
from app.api.errors import add_error_handlers
from app.core.access import AccessMiddleware, read_host
from app.core.config import FRONTEND_DIST
from app.core.errors import ApiError
from app.core.protection import SecurityHeadersMiddleware
from app.services.connectors import send_alerts
from app.services.watching import keep_checking
from app.services.workspace import Workspace

NOT_BUILT = "<p>The NETRA screens are not built yet. Run <code>npm run build</code> in the frontend folder.</p>"


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    app.state.workspace = Workspace.open()
    app.state.workspace.on_new_findings = send_alerts
    checking = asyncio.create_task(keep_checking(app.state.workspace))
    yield
    checking.cancel()


def create_app() -> FastAPI:
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s: %(message)s")
    for noisy in ("google_adk", "google_genai", "httpx"):
        logging.getLogger(noisy).setLevel(logging.ERROR)
    app = FastAPI(title="NETRA", docs_url="/api/docs", openapi_url="/api/openapi.json", redoc_url=None,
                  lifespan=lifespan)  # fmt: skip
    app.add_middleware(GZipMiddleware, minimum_size=1024)
    app.add_middleware(AccessMiddleware, host=read_host())
    app.add_middleware(SecurityHeadersMiddleware)
    add_error_handlers(app)

    @app.get("/api/health", tags=["health"])
    async def read_health() -> dict[str, bool]:
        return {"ok": True}

    @app.get("/api/ready", tags=["health"])
    async def read_ready() -> dict[str, bool]:
        """Healthy means running. Ready also means that the database answers."""
        if not await app.state.workspace.ready():
            raise ApiError(503, "The database does not answer.")
        return {"ok": True}

    app.include_router(workspace.router)
    app.include_router(operators.router)
    app.include_router(voice.router)
    app.mount("/assets", StaticFiles(directory=FRONTEND_DIST / "assets", check_dir=False), name="assets")

    @app.get("/{path:path}", include_in_schema=False, response_model=None)
    async def read_frontend(path: str) -> FileResponse | HTMLResponse:
        if path == "api" or path.startswith("api/"):
            raise ApiError(404, "There is nothing at this address.")
        index = FRONTEND_DIST / "index.html"
        if not index.is_file():
            return HTMLResponse(NOT_BUILT, 503)
        # The browser checks for a new version each time. The files it refers to have unique names.
        return FileResponse(index, headers={"Cache-Control": "no-cache"})

    return app

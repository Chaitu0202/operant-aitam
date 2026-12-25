"""Starts NETRA: python -m app"""

import os
import socket
import sys
import threading
import webbrowser

import uvicorn

from app.core.access import read_host
from app.core.config import setting


def main() -> None:
    port = int(setting("PORT") or 3000)
    try:
        host = read_host()
    except RuntimeError as problem:
        sys.exit(str(problem))
    with socket.socket() as probe:
        probe.settimeout(0.5)
        if probe.connect_ex(("127.0.0.1", port)) == 0:
            sys.exit(
                f"NETRA is already running, or another program is using port {port}. "
                f"Try http://localhost:{port} in your browser."
            )
    if os.environ.get("NETRA_OPEN"):
        threading.Timer(3, webbrowser.open, [f"http://localhost:{port}"]).start()
    print(f"NETRA is running at http://localhost:{port}", flush=True)
    # One process, because it holds the workspace in memory. Heavy scans can go to Celery workers.
    uvicorn.run("app.main:create_app", factory=True, host=host, port=port, log_level="warning",
                proxy_headers=False, server_header=False)  # fmt: skip


if __name__ == "__main__":
    main()

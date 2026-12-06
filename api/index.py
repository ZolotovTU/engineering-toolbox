"""Vercel entrypoint: the FastAPI app as one ASGI function.

Local development still uses `uvicorn main:app` inside `backend/`. On Vercel
every request to `/api/<path>` is rewritten here; the prefix is stripped so the
same routes work in both environments.
"""

from __future__ import annotations

import sys
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "backend"))

from main import app as fastapi_app  # noqa: E402


class StripApiPrefix:
    """Remove the `/api` prefix before FastAPI routes the request.

    Registered via `add_middleware` on purpose: `app` must remain a FastAPI
    (Starlette) instance, otherwise the Vercel Python runtime cannot tell that
    the export is an ASGI application.
    """

    def __init__(self, app: Any) -> None:
        self.app = app

    async def __call__(self, scope: dict, receive: Any, send: Any) -> None:
        if scope.get("type") == "http":
            path = scope.get("path", "")
            if path == "/api" or path.startswith("/api/"):
                scope = dict(scope)
                stripped = path[4:] or "/"
                scope["path"] = stripped
                scope["raw_path"] = stripped.encode()
        await self.app(scope, receive, send)


fastapi_app.add_middleware(StripApiPrefix)

app = fastapi_app

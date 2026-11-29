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
    """Remove the `/api` prefix before FastAPI routes the request."""

    def __init__(self, app: Any) -> None:
        self.app = app

    async def __call__(self, scope: dict, receive: Any, send: Any) -> None:
        if scope.get("type") == "http" and scope.get("path", "").startswith("/api"):
            scope = dict(scope)
            path = scope["path"][4:] or "/"
            scope["path"] = path
            scope["raw_path"] = path.encode()
        await self.app(scope, receive, send)


app = StripApiPrefix(fastapi_app)

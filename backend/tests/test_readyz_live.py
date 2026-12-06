"""Live readiness checks against the real Supabase project.

Marked `integration`: not part of PR CI. No secret is needed: the test proves
that Supabase rejects an obviously invalid publishable key, and that /readyz
turns that into 503 instead of a false green.
"""

from __future__ import annotations

import httpx
import main
import pytest
from fastapi.testclient import TestClient
from settings import Settings

pytestmark = pytest.mark.integration


def _base_url() -> str:
    try:
        url = Settings().supabase_url.rstrip("/")
    except Exception:  # noqa: BLE001 - missing or invalid local env
        pytest.skip("backend/.env has no readable SUPABASE_URL")
    if not url:
        pytest.skip("SUPABASE_URL is not configured in backend/.env")
    return url


def test_auth_settings_rejects_invalid_publishable_key():
    base = _base_url()
    response = httpx.get(
        f"{base}/auth/v1/settings",
        headers={"apikey": "sb_publishable_definitely_invalid"},
        timeout=10,
    )
    assert response.status_code in {400, 401}, response.text[:120]


def test_readyz_is_503_for_invalid_publishable_key():
    base = _base_url()

    def bad_settings() -> Settings:
        return Settings(
            _env_file=None,
            supabase_url=base,
            supabase_publishable_key="sb_publishable_definitely_invalid",
        )

    main._READYZ_CACHE["at"] = float("-inf")
    overrides = main.app.dependency_overrides
    overrides[main.get_settings] = bad_settings
    try:
        response = TestClient(main.app).get("/readyz")
    finally:
        overrides.pop(main.get_settings, None)
        main._READYZ_CACHE["at"] = float("-inf")

    assert response.status_code == 503, response.text
    assert response.json()["checks"]["supabase"] == "config_error"

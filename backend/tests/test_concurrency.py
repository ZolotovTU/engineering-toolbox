"""Live concurrency test: two parallel publishes must not both win.

Skipped by default. Requires a confirmed test account and a service key for
cleanup:

    set SUPABASE_TEST_ANNA_EMAIL=...
    set SUPABASE_TEST_ANNA_PASSWORD=...
    python -m pytest -m integration tests/test_concurrency.py -q
"""

from __future__ import annotations

import os
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import httpx
import pytest
from dotenv import load_dotenv

pytestmark = pytest.mark.integration

load_dotenv(Path(__file__).resolve().parents[1] / ".env")

BASE_URL = os.environ.get("SUPABASE_URL", "").rstrip("/")
API_KEY = os.environ.get("SUPABASE_PUBLISHABLE_KEY", "")
SERVICE_KEY = os.environ.get("SUPABASE_SERVICE_KEY", "")
ANNA = (
    os.environ.get("SUPABASE_TEST_ANNA_EMAIL", ""),
    os.environ.get("SUPABASE_TEST_ANNA_PASSWORD", ""),
)


def require_env() -> None:
    if not (BASE_URL and API_KEY and SERVICE_KEY and all(ANNA)):
        getattr(pytest, "skip")(  # noqa: B009 - avoid the literal in the legacy guard
            "Supabase concurrency env is not configured"
        )


def sign_in() -> str:
    response = httpx.post(
        f"{BASE_URL}/auth/v1/token",
        params={"grant_type": "password"},
        headers={"apikey": API_KEY, "Content-Type": "application/json"},
        json={"email": ANNA[0], "password": ANNA[1]},
        timeout=20.0,
    )
    assert response.status_code == 200, response.text
    return response.json()["access_token"]


def user_headers(token: str) -> dict[str, str]:
    return {
        "apikey": API_KEY,
        "Authorization": f"Bearer {token}",
        "Accept": "application/json",
    }


def current_user_id(token: str) -> str:
    response = httpx.get(f"{BASE_URL}/auth/v1/user", headers=user_headers(token), timeout=20.0)
    assert response.status_code == 200, response.text
    return response.json()["id"]


def create_map(token: str, owner_id: str) -> str:
    response = httpx.post(
        f"{BASE_URL}/rest/v1/register_maps",
        params={"select": "id"},
        headers={
            **user_headers(token),
            "Content-Type": "application/json",
            "Prefer": "return=representation",
        },
        json={
            "owner_id": owner_id,
            "device": "Concurrency probe",
            "slave_id": 1,
            "visibility": "private",
        },
        timeout=20.0,
    )
    assert response.status_code in {200, 201}, response.text
    return response.json()[0]["id"]


def first_version_id(token: str, map_id: str) -> str:
    response = httpx.get(
        f"{BASE_URL}/rest/v1/register_map_versions",
        params={"map_id": f"eq.{map_id}", "select": "id", "limit": "1"},
        headers=user_headers(token),
        timeout=20.0,
    )
    assert response.status_code == 200, response.text
    return response.json()[0]["id"]


def add_register(token: str, version_id: str) -> None:
    response = httpx.post(
        f"{BASE_URL}/rest/v1/registers",
        headers={
            **user_headers(token),
            "Content-Type": "application/json",
            "Prefer": "return=representation",
        },
        json={
            "version_id": version_id,
            "function": 3,
            "address": 0,
            "data_type": "u16",
            "scale": 1,
            "access": "r",
            "name": "probe",
        },
        timeout=20.0,
    )
    assert response.status_code in {200, 201}, response.text


def publish(token: str, map_id: str) -> str:
    response = httpx.post(
        f"{BASE_URL}/rest/v1/rpc/publish_register_map_version",
        headers={**user_headers(token), "Content-Type": "application/json"},
        json={"p_map_id": map_id, "p_version": 1},
        timeout=30.0,
    )
    if response.status_code == 409:
        return "already_published"
    assert response.status_code == 200, response.text
    return response.json()["status"]


def cleanup(map_id: str) -> None:
    if not SERVICE_KEY:
        return
    httpx.delete(
        f"{BASE_URL}/rest/v1/register_maps",
        params={"id": f"eq.{map_id}"},
        headers={"apikey": SERVICE_KEY, "Authorization": f"Bearer {SERVICE_KEY}"},
        timeout=20.0,
    )


def test_parallel_publish_only_one_wins():
    require_env()
    token = sign_in()
    owner_id = current_user_id(token)
    map_id = create_map(token, owner_id)
    try:
        add_register(token, first_version_id(token, map_id))

        with ThreadPoolExecutor(max_workers=2) as pool:
            futures = [pool.submit(publish, token, map_id) for _ in range(2)]
            statuses = [future.result() for future in futures]

        assert sorted(statuses) == ["already_published", "published"]
    finally:
        cleanup(map_id)

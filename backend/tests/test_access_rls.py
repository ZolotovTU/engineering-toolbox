"""Negative access tests against a real Supabase project.

Skipped by default: they need two confirmed accounts and network access.

    set SUPABASE_TEST_ANNA_EMAIL=...
    set SUPABASE_TEST_ANNA_PASSWORD=...
    set SUPABASE_TEST_BORIS_EMAIL=...
    set SUPABASE_TEST_BORIS_PASSWORD=...
    python -m pytest -m integration tests/test_access_rls.py -q
"""

from __future__ import annotations

import os
import uuid
from pathlib import Path

import httpx
import pytest
from dotenv import load_dotenv

pytestmark = pytest.mark.integration

# The API itself reads .env through pydantic-settings; pytest does not, so the
# test module loads it explicitly before reading os.environ.
load_dotenv(Path(__file__).resolve().parents[1] / ".env")

BASE_URL = os.environ.get("SUPABASE_URL", "").rstrip("/")
API_KEY = os.environ.get("SUPABASE_PUBLISHABLE_KEY", "")

ANNA = (
    os.environ.get("SUPABASE_TEST_ANNA_EMAIL", ""),
    os.environ.get("SUPABASE_TEST_ANNA_PASSWORD", ""),
)
BORIS = (
    os.environ.get("SUPABASE_TEST_BORIS_EMAIL", ""),
    os.environ.get("SUPABASE_TEST_BORIS_PASSWORD", ""),
)


def require_env() -> None:
    if not (BASE_URL and API_KEY and all(ANNA) and all(BORIS)):
        pytest.skip("Supabase integration env is not configured")


def sign_in(credentials: tuple[str, str]) -> str:
    response = httpx.post(
        f"{BASE_URL}/auth/v1/token",
        params={"grant_type": "password"},
        headers={"apikey": API_KEY, "Content-Type": "application/json"},
        json={"email": credentials[0], "password": credentials[1]},
        timeout=20.0,
    )
    assert response.status_code == 200, response.text
    return response.json()["access_token"]


def headers(token: str) -> dict[str, str]:
    return {
        "apikey": API_KEY,
        "Authorization": f"Bearer {token}",
        "Accept": "application/json",
    }


def current_user_id(token: str) -> str:
    response = httpx.get(f"{BASE_URL}/auth/v1/user", headers=headers(token), timeout=20.0)
    assert response.status_code == 200, response.text
    return response.json()["id"]


@pytest.fixture(scope="module")
def tokens() -> dict[str, str]:
    require_env()
    return {"anna": sign_in(ANNA), "boris": sign_in(BORIS)}


@pytest.fixture
def anna_map(tokens: dict[str, str]):
    owner_id = current_user_id(tokens["anna"])
    created = httpx.post(
        f"{BASE_URL}/rest/v1/register_maps",
        params={"select": "id"},
        headers={**headers(tokens["anna"]), "Prefer": "return=representation"},
        json={
            "owner_id": owner_id,
            "device": "RLS probe",
            "slave_id": 1,
            "visibility": "private",
        },
        timeout=20.0,
    )
    assert created.status_code in {200, 201}, created.text
    map_id = created.json()[0]["id"]
    try:
        yield map_id
    finally:
        httpx.delete(
            f"{BASE_URL}/rest/v1/register_maps",
            params={"id": f"eq.{map_id}"},
            headers=headers(tokens["anna"]),
            timeout=20.0,
        )


def test_boris_cannot_read_private_map(tokens, anna_map):
    response = httpx.get(
        f"{BASE_URL}/rest/v1/register_maps",
        params={"id": f"eq.{anna_map}", "select": "id"},
        headers=headers(tokens["boris"]),
        timeout=20.0,
    )
    assert response.status_code == 200
    assert response.json() == []


def test_boris_cannot_update_foreign_map(tokens, anna_map):
    response = httpx.patch(
        f"{BASE_URL}/rest/v1/register_maps",
        params={"id": f"eq.{anna_map}", "select": "id"},
        headers={**headers(tokens["boris"]), "Prefer": "return=representation"},
        json={"device": "hijacked"},
        timeout=20.0,
    )
    assert response.status_code == 200
    assert response.json() == []


def test_boris_cannot_insert_register_into_foreign_draft(tokens, anna_map):
    versions = httpx.get(
        f"{BASE_URL}/rest/v1/register_map_versions",
        params={"map_id": f"eq.{anna_map}", "select": "id", "limit": "1"},
        headers=headers(tokens["anna"]),
        timeout=20.0,
    )
    version_id = versions.json()[0]["id"]
    response = httpx.post(
        f"{BASE_URL}/rest/v1/registers",
        headers={**headers(tokens["boris"]), "Prefer": "return=representation"},
        json={
            "version_id": version_id,
            "function": 3,
            "address": 0,
            "data_type": "u16",
            "access": "r",
            "name": "injected",
        },
        timeout=20.0,
    )
    assert response.status_code in {401, 403}


def test_user_cannot_write_catalog(tokens):
    response = httpx.post(
        f"{BASE_URL}/rest/v1/catalog_items",
        headers={**headers(tokens["boris"]), "Prefer": "return=representation"},
        json={
            "kind": "package",
            "code": "rls-probe",
            "title": "RLS probe",
            "summary": "should be rejected",
            "published": True,
        },
        timeout=20.0,
    )
    assert response.status_code in {401, 403}


def test_editor_sees_own_draft_user_does_not(tokens):
    service = os.environ.get("SUPABASE_SERVICE_KEY", "").strip()
    assert service, "SUPABASE_SERVICE_KEY is required for this test"
    code = f"rls-draft-{uuid.uuid4().hex[:8]}"
    payload = {
        "kind": "package",
        "code": code,
        "title": "Draft probe",
        "summary": "unpublished draft",
        "published": False,
    }
    created = httpx.post(
        f"{BASE_URL}/rest/v1/catalog_items",
        params={"select": "id"},
        headers={**headers(tokens["anna"]), "Prefer": "return=representation"},
        json=payload,
        timeout=20.0,
    )
    assert created.status_code == 201, created.text
    item_id = created.json()[0]["id"]
    try:
        visible = httpx.get(
            f"{BASE_URL}/rest/v1/catalog_items",
            params={"code": f"eq.{code}", "select": "id"},
            headers=headers(tokens["boris"]),
            timeout=20.0,
        )
        assert visible.status_code == 200
        assert visible.json() == []
    finally:
        httpx.delete(
            f"{BASE_URL}/rest/v1/catalog_items",
            params={"id": f"eq.{item_id}"},
            headers={"apikey": service, "Authorization": f"Bearer {service}"},
            timeout=20.0,
        )


def service_headers() -> dict[str, str]:
    service = os.environ.get("SUPABASE_SERVICE_KEY", "").strip()
    assert service, "SUPABASE_SERVICE_KEY is required for this test"
    return {
        "apikey": service,
        "Authorization": f"Bearer {service}",
        "Content-Type": "application/json",
    }


def test_published_version_is_immutable_live(tokens):
    anna = current_user_id(tokens["anna"])
    service = service_headers()
    created = httpx.post(
        f"{BASE_URL}/rest/v1/register_maps",
        params={"select": "id"},
        headers={**headers(tokens["anna"]), "Prefer": "return=representation"},
        json={"owner_id": anna, "device": "immutability probe", "slave_id": 1},
        timeout=20.0,
    )
    assert created.status_code in {200, 201}, created.text
    map_id = created.json()[0]["id"]
    try:
        versions = httpx.get(
            f"{BASE_URL}/rest/v1/register_map_versions",
            params={"map_id": f"eq.{map_id}", "select": "id,version,status"},
            headers=headers(tokens["anna"]),
            timeout=20.0,
        )
        version_id = versions.json()[0]["id"]
        register = httpx.post(
            f"{BASE_URL}/rest/v1/registers",
            params={"select": "id,name"},
            headers={**headers(tokens["anna"]), "Prefer": "return=representation"},
            json={
                "version_id": version_id,
                "function": 3,
                "address": 0,
                "data_type": "u16",
                "access": "r",
                "name": "immutable probe",
            },
            timeout=20.0,
        )
        assert register.status_code in {200, 201}, register.text
        register_id = register.json()[0]["id"]

        published = httpx.post(
            f"{BASE_URL}/rest/v1/rpc/publish_register_map_version",
            headers={**headers(tokens["anna"]), "Content-Type": "application/json"},
            json={"p_map_id": map_id, "p_version": 1},
            timeout=20.0,
        )
        assert published.status_code == 200, published.text
        assert published.json()["status"] == "published"

        httpx.patch(
            f"{BASE_URL}/rest/v1/registers",
            params={"id": f"eq.{register_id}"},
            headers={**headers(tokens["anna"]), "Prefer": "return=representation"},
            json={"name": "hacked"},
            timeout=20.0,
        )
        check = httpx.get(
            f"{BASE_URL}/rest/v1/registers",
            params={"id": f"eq.{register_id}", "select": "name"},
            headers=headers(tokens["anna"]),
            timeout=20.0,
        )
        assert check.json()[0]["name"] == "immutable probe"
    finally:
        httpx.delete(
            f"{BASE_URL}/rest/v1/register_maps",
            params={"id": f"eq.{map_id}"},
            headers=service,
            timeout=20.0,
        )


def test_unpublished_doc_source_is_hidden(tokens):
    service = service_headers()
    library_id = f"/rls/probe-{uuid.uuid4().hex[:8]}"
    created = httpx.post(
        f"{BASE_URL}/rest/v1/doc_sources",
        params={"select": "id"},
        headers={**service, "Prefer": "return=representation"},
        json={
            "library_id": library_id,
            "title": "Hidden probe",
            "vendor": "probe",
            "kind": "hal_manual",
            "source_url": "https://example.test/doc",
            "published": False,
        },
        timeout=20.0,
    )
    assert created.status_code in {200, 201}, created.text
    source_id = created.json()[0]["id"]
    try:
        vector = "[" + ",".join(["0"] * 1536) + "]"
        chunk = httpx.post(
            f"{BASE_URL}/rest/v1/doc_chunks",
            headers=service,
            json={
                "id": f"{source_id}:1:0",
                "source_id": source_id,
                "topic": "probe",
                "content": "hidden probe",
                "source_url": "https://example.test/doc#1",
                "content_hash": "a" * 64,
                "embedding": vector,
                "embedding_model": "probe-model",
            },
            timeout=20.0,
        )
        assert chunk.status_code in {200, 201}, chunk.text

        sources = httpx.get(
            f"{BASE_URL}/rest/v1/doc_sources",
            params={"id": f"eq.{source_id}", "select": "id"},
            headers=headers(tokens["boris"]),
            timeout=20.0,
        )
        assert sources.json() == []
        chunks = httpx.get(
            f"{BASE_URL}/rest/v1/doc_chunks",
            params={"source_id": f"eq.{source_id}", "select": "id"},
            headers=headers(tokens["boris"]),
            timeout=20.0,
        )
        assert chunks.json() == []
    finally:
        httpx.delete(
            f"{BASE_URL}/rest/v1/doc_sources",
            params={"id": f"eq.{source_id}"},
            headers=service,
            timeout=20.0,
        )


def test_qa_runs_are_isolated(tokens):
    service = service_headers()
    anna = current_user_id(tokens["anna"])
    created = httpx.post(
        f"{BASE_URL}/rest/v1/qa_runs",
        params={"select": "id"},
        headers={**headers(tokens["anna"]), "Prefer": "return=representation"},
        json={"user_id": anna, "question": "isolation probe", "status": "ok"},
        timeout=20.0,
    )
    assert created.status_code in {200, 201}, created.text
    run_id = created.json()[0]["id"]
    try:
        hidden = httpx.get(
            f"{BASE_URL}/rest/v1/qa_runs",
            params={"id": f"eq.{run_id}", "select": "id"},
            headers=headers(tokens["boris"]),
            timeout=20.0,
        )
        assert hidden.json() == []
        own = httpx.get(
            f"{BASE_URL}/rest/v1/qa_runs",
            params={"id": f"eq.{run_id}", "select": "id"},
            headers=headers(tokens["anna"]),
            timeout=20.0,
        )
        assert own.json() == [{"id": run_id}]
    finally:
        httpx.delete(
            f"{BASE_URL}/rest/v1/qa_runs",
            params={"id": f"eq.{run_id}"},
            headers=service,
            timeout=20.0,
        )


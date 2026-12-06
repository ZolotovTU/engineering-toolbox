"""Blind spots: validation boundaries, error paths and contract edges.

These tests complement the happy-path contract tests. They use the same
in-memory fakes and never touch the network.
"""

from __future__ import annotations

import re
import uuid

import httpx
import pytest
from settings import Settings

from tests.test_maps import MAP_BODY, create_map
from tests.test_publish import TEMPERATURE, put_registers

# ---------------------------------------------------------------------------
# Auth
# ---------------------------------------------------------------------------


@pytest.mark.parametrize(
    "headers",
    [
        {},
        {"Authorization": ""},
        {"Authorization": "Bearer "},
        {"Authorization": "Token abc"},
        {"Authorization": "Bearer unknown-token"},
    ],
)
def test_auth_rejects_missing_or_broken_session(api, headers):
    response = api.client.get("/me", headers=headers)
    assert response.status_code == 401
    assert response.json()["detail"]["code"] == "unauthorized"


def test_health_stays_public(api):
    assert api.client.get("/health").json() == {"status": "ok"}


def test_request_id_is_echoed(api):
    response = api.client.get("/health", headers={"X-Request-ID": "trace-123"})
    assert response.headers["x-request-id"] == "trace-123"


def test_request_id_is_generated_and_sanitized(api):
    generated = api.client.get("/health")
    assert re.fullmatch(r"[0-9a-f]{32}", generated.headers["x-request-id"])

    hostile = api.client.get("/health", headers={"X-Request-ID": "bad value with spaces"})
    assert re.fullmatch(r"[0-9a-f]{32}", hostile.headers["x-request-id"])


def test_readyz_reports_missing_config(api):
    api.client_app._READYZ_CACHE["at"] = float("-inf")

    def missing() -> Settings:
        return Settings(
            _env_file=None,
            supabase_url="",
            supabase_publishable_key="",
        )

    overrides = api.client_app.app.dependency_overrides
    overrides[api.client_app.get_settings] = missing
    try:
        response = api.client.get("/readyz")
    finally:
        overrides.pop(api.client_app.get_settings, None)

    assert response.status_code == 503
    assert response.json() == {
        "status": "degraded",
        "checks": {"supabase": "not_configured", "postgrest": "not_configured"},
    }


class ReadyResponse:
    def __init__(self, status_code: int) -> None:
        self.status_code = status_code


def _ready_settings() -> Settings:
    return Settings(
        _env_file=None,
        supabase_url="https://example.test",
        supabase_publishable_key="test-key",
    )


def _readyz(api, monkeypatch, fake_get):
    api.client_app._READYZ_CACHE["at"] = float("-inf")
    overrides = api.client_app.app.dependency_overrides
    overrides[api.client_app.get_settings] = _ready_settings
    monkeypatch.setattr(api.client_app.httpx, "get", fake_get)
    try:
        return api.client.get("/readyz")
    finally:
        overrides.pop(api.client_app.get_settings, None)


def test_readyz_ok_when_auth_and_postgrest_answer(api, monkeypatch):
    response = _readyz(api, monkeypatch, lambda *a, **k: ReadyResponse(200))
    assert response.status_code == 200
    assert response.json() == {
        "status": "ok",
        "checks": {"supabase": "ok", "postgrest": "ok"},
    }


def test_readyz_config_error_is_503(api, monkeypatch):
    response = _readyz(api, monkeypatch, lambda *a, **k: ReadyResponse(401))
    assert response.status_code == 503
    assert response.json()["checks"] == {
        "supabase": "config_error",
        "postgrest": "ok",
    }


def test_readyz_postgrest_root_401_is_reachable(api, monkeypatch):
    def fake_get(url, *args, **kwargs):
        return ReadyResponse(200 if "auth/v1/settings" in url else 401)

    response = _readyz(api, monkeypatch, fake_get)
    assert response.status_code == 200
    assert response.json() == {
        "status": "ok",
        "checks": {"supabase": "ok", "postgrest": "ok"},
    }


def test_readyz_requests_auth_settings_and_postgrest(api, monkeypatch):
    calls: list[tuple[str, dict[str, str]]] = []

    def fake_get(url, *args, **kwargs):
        calls.append((url, kwargs.get("headers") or {}))
        return ReadyResponse(200)

    assert _readyz(api, monkeypatch, fake_get).status_code == 200
    assert [url for url, _ in calls] == [
        "https://example.test/auth/v1/settings",
        "https://example.test/rest/v1/",
    ]
    assert all(headers.get("apikey") == "test-key" for _, headers in calls)


@pytest.mark.parametrize(
    ("code", "expected"),
    [
        (403, "config_error"),
        (404, "http_404"),
        (429, "http_429"),
        (503, "http_503"),
    ],
)
def test_readyz_maps_auth_errors(api, monkeypatch, code, expected):
    def fake_get(url, *args, **kwargs):
        return ReadyResponse(code if "auth/v1/settings" in url else 200)

    response = _readyz(api, monkeypatch, fake_get)
    assert response.status_code == 503
    assert response.json()["checks"] == {"supabase": expected, "postgrest": "ok"}


def test_readyz_invalid_api_key_is_503(api, monkeypatch):
    def fake_get(url, *args, **kwargs):
        # Auth validates the key; PostgREST answers "Secret API key required".
        return ReadyResponse(401)

    response = _readyz(api, monkeypatch, fake_get)
    assert response.status_code == 503
    assert response.json()["checks"] == {
        "supabase": "config_error",
        "postgrest": "ok",
    }


def test_readyz_http_error_is_503(api, monkeypatch):
    response = _readyz(api, monkeypatch, lambda *a, **k: ReadyResponse(500))
    assert response.status_code == 503
    assert response.json()["checks"] == {
        "supabase": "http_500",
        "postgrest": "http_500",
    }


@pytest.mark.parametrize("error", [httpx.ConnectError("boom"), httpx.ReadTimeout("slow")])
def test_readyz_network_errors_are_503(api, monkeypatch, error):
    def fake_get(url, *args, **kwargs):
        if "auth/v1/settings" in url:
            raise error
        return ReadyResponse(200)

    response = _readyz(api, monkeypatch, fake_get)
    assert response.status_code == 503
    assert response.json()["checks"] == {
        "supabase": "unreachable",
        "postgrest": "ok",
    }


def test_readyz_postgrest_500_is_503(api, monkeypatch):
    def fake_get(url, *args, **kwargs):
        return ReadyResponse(200 if "auth/v1/settings" in url else 500)

    response = _readyz(api, monkeypatch, fake_get)
    assert response.status_code == 503
    assert response.json()["checks"] == {
        "supabase": "ok",
        "postgrest": "http_500",
    }


@pytest.mark.parametrize("code", [429, 503])
def test_readyz_postgrest_transient_errors_are_503(api, monkeypatch, code):
    def fake_get(url, *args, **kwargs):
        return ReadyResponse(200 if "auth/v1/settings" in url else code)

    response = _readyz(api, monkeypatch, fake_get)
    assert response.status_code == 503
    assert response.json()["checks"] == {
        "supabase": "ok",
        "postgrest": f"http_{code}",
    }


def test_readyz_unreachable_is_503(api, monkeypatch):
    def fail(*args, **kwargs):
        raise httpx.ConnectError("boom")

    response = _readyz(api, monkeypatch, fail)
    assert response.status_code == 503
    assert response.json()["checks"] == {
        "supabase": "unreachable",
        "postgrest": "unreachable",
    }


def test_readyz_invalid_url_is_503(api, monkeypatch):
    def fail(*args, **kwargs):
        raise httpx.InvalidURL("bad url")

    response = _readyz(api, monkeypatch, fail)
    assert response.status_code == 503
    assert response.json()["checks"] == {
        "supabase": "unreachable",
        "postgrest": "unreachable",
    }


def test_readyz_is_cached(api, monkeypatch):
    calls = {"count": 0}

    def fake_get(*args, **kwargs):
        calls["count"] += 1
        return ReadyResponse(200)

    assert _readyz(api, monkeypatch, fake_get).status_code == 200
    assert calls["count"] == 2
    assert api.client.get("/readyz").status_code == 200
    assert calls["count"] == 2


def test_readyz_cache_expires_after_ttl(api, monkeypatch):
    clock = {"now": 100.0}
    calls = {"count": 0}

    def fake_now() -> float:
        return clock["now"]

    def fake_get(*args, **kwargs):
        calls["count"] += 1
        return ReadyResponse(200)

    monkeypatch.setattr(api.client_app, "_monotonic", fake_now)
    monkeypatch.setattr(api.client_app.httpx, "get", fake_get)
    api.client_app._READYZ_CACHE["at"] = float("-inf")
    overrides = api.client_app.app.dependency_overrides
    overrides[api.client_app.get_settings] = _ready_settings
    try:
        assert api.client.get("/readyz").status_code == 200
        assert calls["count"] == 2

        # 9.999 s after the check: still cached.
        clock["now"] = 109.999
        assert api.client.get("/readyz").status_code == 200
        assert calls["count"] == 2

        # 10.0 s: TTL boundary, the next call re-checks both services.
        clock["now"] = 110.0
        assert api.client.get("/readyz").status_code == 200
        assert calls["count"] == 4
    finally:
        overrides.pop(api.client_app.get_settings, None)
        api.client_app._READYZ_CACHE["at"] = float("-inf")


# ---------------------------------------------------------------------------
# Register maps: creation and paging boundaries
# ---------------------------------------------------------------------------


@pytest.mark.parametrize(
    "override",
    [
        {"device": ""},
        {"device": "x" * 121},
        {"slave_id": 0},
        {"slave_id": 248},
        {"visibility": "secret"},
        {"vendor": "v" * 121},
        {"model": "m" * 121},
        {"description": "d" * 2001},
        {"unexpected": True},
    ],
)
def test_create_map_rejects_invalid_input(api, user_headers, override):
    response = api.client.post(
        "/register-maps", json={**MAP_BODY, **override}, headers=user_headers
    )
    assert response.status_code == 422, response.text


@pytest.mark.parametrize("slave_id", [1, 247])
def test_create_map_accepts_slave_id_boundaries(api, user_headers, slave_id):
    response = api.client.post(
        "/register-maps", json={**MAP_BODY, "slave_id": slave_id}, headers=user_headers
    )
    assert response.status_code == 201, response.text
    assert response.json()["slave_id"] == slave_id


@pytest.mark.parametrize(
    "query",
    ["limit=0", "limit=51", "offset=-1", "query=" + ("q" * 101)],
)
def test_list_maps_rejects_out_of_range_paging(api, user_headers, query):
    response = api.client.get(f"/register-maps?{query}", headers=user_headers)
    assert response.status_code == 422, response.text


def test_patch_map_rejects_empty_payload(api, user_headers):
    created = create_map(api, user_headers)
    response = api.client.patch(f"/register-maps/{created['id']}", json={}, headers=user_headers)
    assert response.status_code == 422
    assert response.json()["detail"]["code"] == "validation_error"


def test_patch_map_rejects_invalid_slave(api, user_headers):
    created = create_map(api, user_headers)
    response = api.client.patch(
        f"/register-maps/{created['id']}",
        json={"slave_id": 248},
        headers=user_headers,
    )
    assert response.status_code == 422


def test_map_routes_reject_malformed_uuid(api, user_headers):
    response = api.client.get("/register-maps/not-a-uuid", headers=user_headers)
    assert response.status_code == 422


def test_unknown_map_and_version_are_404(api, user_headers):
    missing = uuid.uuid4()
    assert api.client.get(f"/register-maps/{missing}", headers=user_headers).status_code == 404
    assert api.client.delete(f"/register-maps/{missing}", headers=user_headers).status_code == 404
    assert (
        api.client.post(f"/register-maps/{missing}/versions", headers=user_headers).status_code
        == 404
    )

    created = create_map(api, user_headers)
    response = api.client.get(f"/register-maps/{created['id']}/versions/99", headers=user_headers)
    assert response.status_code == 404
    assert response.json()["detail"]["code"] == "map_not_found"


# ---------------------------------------------------------------------------
# Registers: numeric boundaries and shapes
# ---------------------------------------------------------------------------


def test_register_address_boundaries(api, user_headers):
    created = create_map(api, user_headers)

    ok_low = put_registers(api, user_headers, created["id"], 1, [dict(TEMPERATURE, address=0)])
    assert ok_low.status_code == 200, ok_low.text

    ok_high = put_registers(
        api,
        user_headers,
        created["id"],
        1,
        [dict(TEMPERATURE, address=65535, data_type="u16")],
    )
    assert ok_high.status_code == 200, ok_high.text

    too_high = put_registers(
        api,
        user_headers,
        created["id"],
        1,
        [dict(TEMPERATURE, address=65536)],
    )
    assert too_high.status_code == 422

    negative = put_registers(
        api,
        user_headers,
        created["id"],
        1,
        [dict(TEMPERATURE, address=-1)],
    )
    assert negative.status_code == 422


def test_register_32bit_address_overflow(api, user_headers):
    created = create_map(api, user_headers)
    too_high = put_registers(
        api,
        user_headers,
        created["id"],
        1,
        [dict(TEMPERATURE, address=65535, data_type="u32")],
    )
    assert too_high.status_code == 422

    ok = put_registers(
        api,
        user_headers,
        created["id"],
        1,
        [dict(TEMPERATURE, address=65534, data_type="u32")],
    )
    assert ok.status_code == 200, ok.text


def test_register_scale_zero_is_rejected(api, user_headers):
    created = create_map(api, user_headers)
    response = put_registers(api, user_headers, created["id"], 1, [dict(TEMPERATURE, scale=0)])
    assert response.status_code == 422


@pytest.mark.parametrize(
    "register",
    [
        dict(TEMPERATURE, data_type="bit", bit_offset=15, bit_length=2),
        dict(TEMPERATURE, data_type="bit", bit_offset=16, bit_length=1),
        dict(TEMPERATURE, data_type="bit", bit_offset=None, bit_length=1),
        dict(TEMPERATURE, data_type="u16", bit_offset=0, bit_length=1),
        dict(TEMPERATURE, data_type="unknown"),
        dict(TEMPERATURE, function=5),
    ],
)
def test_register_shape_validation(api, user_headers, register):
    created = create_map(api, user_headers)
    response = put_registers(api, user_headers, created["id"], 1, [register])
    assert response.status_code == 422, response.text


def test_register_duplicate_slot_is_rejected(api, user_headers):
    created = create_map(api, user_headers)
    response = put_registers(
        api,
        user_headers,
        created["id"],
        1,
        [TEMPERATURE, dict(TEMPERATURE, name="Copy")],
    )
    assert response.status_code == 422
    assert response.json()["detail"]["code"] == "invalid_map"


def test_register_limit_is_bounded(api, user_headers):
    created = create_map(api, user_headers)
    registers = [dict(TEMPERATURE, address=i, name=f"R{i}") for i in range(2001)]
    response = put_registers(api, user_headers, created["id"], 1, registers)
    assert response.status_code == 422


def test_publish_rejects_unknown_version(api, user_headers):
    created = create_map(api, user_headers)
    response = api.client.post(
        f"/register-maps/{created['id']}/versions/99/publish", headers=user_headers
    )
    assert response.status_code == 404
    assert response.json()["detail"]["code"] == "map_not_found"


def test_publish_rejects_double_publish(api, user_headers):
    created = create_map(api, user_headers)
    put_registers(api, user_headers, created["id"], 1, [TEMPERATURE])
    first = api.client.post(
        f"/register-maps/{created['id']}/versions/1/publish", headers=user_headers
    )
    assert first.status_code == 200
    again = api.client.post(
        f"/register-maps/{created['id']}/versions/1/publish", headers=user_headers
    )
    assert again.status_code == 409
    assert again.json()["detail"]["code"] == "already_published"


# ---------------------------------------------------------------------------
# Catalog: input boundaries and contract checks
# ---------------------------------------------------------------------------


def test_catalog_rejects_unknown_kind_and_long_query(api, user_headers):
    bad_kind = api.client.get("/catalog?kind=unknown", headers=user_headers)
    assert bad_kind.status_code == 422
    long_query = api.client.get("/catalog?query=" + ("q" * 101), headers=user_headers)
    assert long_query.status_code == 422


def test_catalog_rejects_non_http_source_url(api, user_headers):
    api.catalog.editor = True
    payload = {
        "kind": "package",
        "code": "XSS-1",
        "title": "XSS",
        "summary": "x",
        "source_url": "javascript:alert(1)",
        "published": True,
    }
    response = api.client.post("/catalog", json=payload, headers=user_headers)
    assert response.status_code == 422


def test_catalog_rejects_oversized_data(api, user_headers):
    api.catalog.editor = True
    payload = {
        "kind": "package",
        "code": "BIG-1",
        "title": "Big",
        "summary": "big",
        "data": {"blob": "x" * 9000},
        "published": True,
    }
    response = api.client.post("/catalog", json=payload, headers=user_headers)
    assert response.status_code == 422


def test_catalog_data_limit_counts_utf8_not_escapes(api, user_headers):
    api.catalog.editor = True
    cyrillic = {
        "kind": "package",
        "code": "CYR-1",
        "title": "Кириллица",
        "summary": "Короткая запись",
        "data": {"note": "привет " * 100},
        "published": True,
    }
    accepted = api.client.post("/catalog", json=cyrillic, headers=user_headers)
    assert accepted.status_code == 201, accepted.text

    cyrillic["code"] = "CYR-2"
    cyrillic["data"] = {"note": "я" * 9000}
    rejected = api.client.post("/catalog", json=cyrillic, headers=user_headers)
    assert rejected.status_code == 422


def test_catalog_rejects_long_source_url_and_tags(api, user_headers):
    api.catalog.editor = True
    base = {
        "kind": "package",
        "code": "BOUND-1",
        "title": "Bounds",
        "summary": "bounds",
        "published": True,
    }
    long_url = api.client.post(
        "/catalog",
        json={**base, "source_url": "https://example.test/" + "x" * 2048},
        headers=user_headers,
    )
    assert long_url.status_code == 422

    base["code"] = "BOUND-2"
    many_tags = api.client.post(
        "/catalog",
        json={**base, "tags": ["t"] * 51},
        headers=user_headers,
    )
    assert many_tags.status_code == 422

    base["code"] = "BOUND-3"
    long_tag = api.client.post(
        "/catalog",
        json={**base, "tags": ["x" * 65]},
        headers=user_headers,
    )
    assert long_tag.status_code == 422


def test_catalog_validation_keeps_pydantic_envelope(api, user_headers):
    api.catalog.editor = True
    response = api.client.post(
        "/catalog",
        json={
            "kind": "not-a-kind",
            "code": "SHORT-1",
            "title": "Short",
            "summary": "short title",
            "published": True,
        },
        headers=user_headers,
    )
    assert response.status_code == 422, response.text
    detail = response.json()["detail"]
    assert isinstance(detail, list) and detail
    assert detail[0]["loc"] == ["body", "kind"]
    assert "input" not in detail[0]


def test_catalog_accepts_uppercase_http_scheme(api, user_headers):
    api.catalog.editor = True
    response = api.client.post(
        "/catalog",
        json={
            "kind": "package",
            "code": "UPPER-1",
            "title": "Upper",
            "summary": "upper",
            "source_url": "HTTPS://example.test/doc",
            "published": True,
        },
        headers=user_headers,
    )
    assert response.status_code == 201, response.text


def test_catalog_rejects_non_finite_data(api, user_headers):
    api.catalog.editor = True
    for index, raw in enumerate(("NaN", "Infinity"), start=1):
        body = (
            f'{{"kind":"package","code":"NAN-{index}","title":"NaN",'
            f'"summary":"nan","published":true,"data":{{"x":{raw}}}}}'
        )
        response = api.client.post(
            "/catalog",
            content=body,
            headers={**user_headers, "Content-Type": "application/json"},
        )
        assert response.status_code == 422, response.text


def test_catalog_patch_rejects_non_http_source_url(api, user_headers):
    api.catalog.editor = True
    item = api.catalog.seed()
    response = api.client.patch(
        f"/catalog/{item['id']}",
        json={"source_url": "file:///etc/passwd"},
        headers=user_headers,
    )
    assert response.status_code == 422


def test_catalog_patch_rejects_empty_payload(api, user_headers):
    api.catalog.editor = True
    item = api.catalog.seed()
    response = api.client.patch(f"/catalog/{item['id']}", json={}, headers=user_headers)
    assert response.status_code == 422
    assert response.json()["detail"]["code"] == "validation_error"


# ---------------------------------------------------------------------------
# AI endpoint: input and mode boundaries
# ---------------------------------------------------------------------------


@pytest.mark.parametrize(
    "payload",
    [
        {"question": "hi"},
        {"question": "x" * 1001},
        {"question": "valid question", "unexpected": True},
        {"question": "valid question", "mode": "live"},
    ],
)
def test_assist_rejects_invalid_requests(api, user_headers, payload):
    response = api.client.post("/assist", json=payload, headers=user_headers)
    assert response.status_code == 422
    if payload.get("mode") == "live":
        assert response.json()["detail"]["code"] == "live_mode_unavailable"


def test_assist_extra_filter_is_rejected(api, user_headers):
    response = api.client.post(
        "/assist",
        json={"question": "valid question", "filters": {"unknown": 1}},
        headers=user_headers,
    )
    assert response.status_code == 422


# ---------------------------------------------------------------------------
# CORS
# ---------------------------------------------------------------------------


def test_cors_allows_configured_origin(api):
    response = api.client.options(
        "/health",
        headers={
            "Origin": "http://localhost:3000",
            "Access-Control-Request-Method": "GET",
        },
    )
    assert response.status_code == 200
    assert response.headers.get("access-control-allow-origin") == "http://localhost:3000"


def test_cors_does_not_allow_foreign_origin(api):
    response = api.client.options(
        "/health",
        headers={
            "Origin": "https://evil.test",
            "Access-Control-Request-Method": "GET",
        },
    )
    assert response.headers.get("access-control-allow-origin") is None

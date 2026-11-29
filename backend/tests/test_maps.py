from __future__ import annotations

import uuid

MAP_BODY = {
    "device": "ACME CL-100",
    "vendor": "ACME",
    "model": "CL-100",
    "slave_id": 1,
    "description": "Test map",
    "visibility": "private",
}


def create_map(api, headers, **overrides):
    response = api.client.post(
        "/register-maps", json={**MAP_BODY, **overrides}, headers=headers
    )
    assert response.status_code == 201, response.text
    return response.json()


def test_create_map_creates_first_draft(api, user_headers):
    body = create_map(api, user_headers)
    assert body["published_version"] is None
    assert body["owner_id"] == api.anna_id
    assert [item["version"] for item in body["versions"]] == [1]
    assert body["versions"][0]["status"] == "draft"
    assert body["versions"][0]["register_count"] == 0


def test_create_map_validates_slave_id(api, user_headers):
    response = api.client.post(
        "/register-maps", json={**MAP_BODY, "slave_id": 300}, headers=user_headers
    )
    assert response.status_code == 422


def test_list_maps_returns_page(api, user_headers):
    create_map(api, user_headers)
    create_map(api, user_headers, device="Second device")
    response = api.client.get("/register-maps?limit=10", headers=user_headers)
    assert response.status_code == 200
    body = response.json()
    assert body["total"] == 2
    assert len(body["items"]) == 2
    assert "versions" not in body["items"][0]


def test_get_unknown_map_returns_404(api, user_headers):
    response = api.client.get(f"/register-maps/{uuid.uuid4()}", headers=user_headers)
    assert response.status_code == 404
    assert response.json()["detail"]["code"] == "map_not_found"


def test_patch_map_updates_fields(api, user_headers):
    created = create_map(api, user_headers)
    response = api.client.patch(
        f"/register-maps/{created['id']}",
        json={"device": "Renamed", "visibility": "public"},
        headers=user_headers,
    )
    assert response.status_code == 200
    assert response.json()["device"] == "Renamed"
    assert response.json()["visibility"] == "public"


def test_patch_map_conflict_on_stale_timestamp(api, user_headers):
    created = create_map(api, user_headers)
    api.store.maps[created["id"]]["updated_at"] = "2020-01-01T00:00:00Z"
    response = api.client.patch(
        f"/register-maps/{created['id']}",
        json={"device": "Renamed", "expected_updated_at": "2026-01-01T00:00:00Z"},
        headers=user_headers,
    )
    assert response.status_code == 409
    assert response.json()["detail"]["code"] == "version_conflict"


def test_delete_draft_map(api, user_headers):
    created = create_map(api, user_headers)
    response = api.client.delete(f"/register-maps/{created['id']}", headers=user_headers)
    assert response.status_code == 204
    assert api.store.maps == {}


def test_delete_published_map_is_blocked(api, user_headers):
    created = api.store.seed_map(api.anna_id, published_version=1)
    response = api.client.delete(f"/register-maps/{created['id']}", headers=user_headers)
    assert response.status_code == 409
    assert response.json()["detail"]["code"] == "map_has_published_version"

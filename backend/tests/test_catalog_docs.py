from __future__ import annotations

import uuid


def test_catalog_list_is_public_for_authenticated(api, user_headers):
    api.catalog.seed()
    api.catalog.seed(code="0805", title="SMD 0805")
    response = api.client.get("/catalog?kind=package", headers=user_headers)
    assert response.status_code == 200
    body = response.json()
    assert body["total"] == 2
    assert {item["code"] for item in body["items"]} == {"0603", "0805"}


def test_catalog_search_filters_by_code(api, user_headers):
    api.catalog.seed()
    api.catalog.seed(code="0805", title="SMD 0805")
    response = api.client.get("/catalog?query=0805", headers=user_headers)
    assert response.status_code == 200
    assert [item["code"] for item in response.json()["items"]] == ["0805"]


def test_catalog_write_requires_editor(api, user_headers):
    payload = {
        "kind": "package",
        "code": "0402",
        "title": "SMD 0402",
        "summary": "1.0 x 0.5 mm",
        "published": True,
    }
    response = api.client.post("/catalog", json=payload, headers=user_headers)
    assert response.status_code == 403
    assert response.json()["detail"]["code"] == "forbidden"


def test_catalog_write_allowed_for_editor(api, user_headers):
    api.catalog.editor = True
    payload = {
        "kind": "package",
        "code": "0402",
        "title": "SMD 0402",
        "summary": "1.0 x 0.5 mm",
        "published": True,
    }
    response = api.client.post("/catalog", json=payload, headers=user_headers)
    assert response.status_code == 201
    assert response.json()["code"] == "0402"


def test_catalog_unknown_item_returns_404(api, user_headers):
    response = api.client.get(f"/catalog/{uuid.uuid4()}", headers=user_headers)
    assert response.status_code == 404
    assert response.json()["detail"]["code"] == "catalog_item_not_found"


def test_doc_sources_are_listed(api, user_headers):
    response = api.client.get("/doc-sources", headers=user_headers)
    assert response.status_code == 200
    items = response.json()["items"]
    assert items[0]["library_id"] == "/xywml/stm32f1_hal_doc"
    assert items[0]["chunk_count"] == 34


def test_doc_source_detail(api, user_headers):
    source_id = api.docs.sources[0]["id"]
    response = api.client.get(f"/doc-sources/{source_id}", headers=user_headers)
    assert response.status_code == 200
    body = response.json()
    assert body["topics_detail"] == [
        {"topic": "GPIO", "chunk_count": 20},
        {"topic": "RCC", "chunk_count": 14},
    ]


def test_doc_source_unknown_returns_404(api, user_headers):
    response = api.client.get(f"/doc-sources/{uuid.uuid4()}", headers=user_headers)
    assert response.status_code == 404
    assert response.json()["detail"]["code"] == "source_not_found"


def test_catalog_hides_drafts_from_user(api, user_headers):
    api.catalog.seed(code="DRAFT-1", published=False)
    response = api.client.get("/catalog", headers=user_headers)
    assert response.status_code == 200
    assert response.json()["total"] == 0

    api.catalog.editor = True
    response = api.client.get("/catalog", headers=user_headers)
    assert response.json()["total"] == 1


def test_catalog_patch_by_user_returns_403(api, user_headers):
    item = api.catalog.seed()
    response = api.client.patch(
        f"/catalog/{item['id']}", json={"title": "renamed"}, headers=user_headers
    )
    assert response.status_code == 403
    assert response.json()["detail"]["code"] == "forbidden"


def test_catalog_patch_by_editor_updates_and_bumps_version(api, user_headers):
    api.catalog.editor = True
    item = api.catalog.seed()
    response = api.client.patch(
        f"/catalog/{item['id']}", json={"title": "SMD 0603 (new)"}, headers=user_headers
    )
    assert response.status_code == 200
    assert response.json()["title"] == "SMD 0603 (new)"
    assert response.json()["version"] == 2


def test_catalog_delete_missing_returns_404(api, user_headers):
    response = api.client.delete(f"/catalog/{uuid.uuid4()}", headers=user_headers)
    assert response.status_code == 404
    assert response.json()["detail"]["code"] == "catalog_item_not_found"


def test_catalog_delete_by_user_returns_403(api, user_headers):
    item = api.catalog.seed()
    response = api.client.delete(f"/catalog/{item['id']}", headers=user_headers)
    assert response.status_code == 403
    assert response.json()["detail"]["code"] == "forbidden"
    assert item["id"] in api.catalog.items


def test_catalog_delete_by_admin_returns_204(api, user_headers):
    api.catalog.admin = True
    item = api.catalog.seed()
    response = api.client.delete(f"/catalog/{item['id']}", headers=user_headers)
    assert response.status_code == 204
    assert item["id"] not in api.catalog.items


def test_catalog_duplicate_code_conflicts(api, user_headers):
    api.catalog.editor = True
    api.catalog.seed(code="0603")
    response = api.client.post(
        "/catalog",
        json={
            "kind": "package",
            "code": "0603",
            "title": "Duplicate",
            "summary": "duplicate code",
            "published": True,
        },
        headers=user_headers,
    )
    assert response.status_code == 409
    assert response.json()["detail"]["code"] == "catalog_item_exists"

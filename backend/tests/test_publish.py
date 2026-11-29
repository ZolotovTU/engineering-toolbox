from __future__ import annotations

from tests.test_maps import create_map

TEMPERATURE = {
    "function": 3,
    "address": 0,
    "data_type": "s16",
    "scale": 0.1,
    "unit": "°C",
    "access": "r",
    "name": "Temperature",
}


def put_registers(api, headers, map_id, version, registers):
    return api.client.put(
        f"/register-maps/{map_id}/versions/{version}/registers",
        json={"registers": registers},
        headers=headers,
    )


def test_put_registers_duplicate_slot(api, user_headers):
    created = create_map(api, user_headers)
    response = put_registers(
        api, user_headers, created["id"], 1, [TEMPERATURE, dict(TEMPERATURE, name="Copy")]
    )
    assert response.status_code == 422
    detail = response.json()["detail"]
    assert detail["code"] == "invalid_map"
    assert detail["details"][0]["field"] == "address"


def test_bit_register_requires_offsets(api, user_headers):
    created = create_map(api, user_headers)
    response = put_registers(
        api,
        user_headers,
        created["id"],
        1,
        [dict(TEMPERATURE, data_type="bit")],
    )
    assert response.status_code == 422


def test_publish_empty_map_is_rejected(api, user_headers):
    created = create_map(api, user_headers)
    response = api.client.post(
        f"/register-maps/{created['id']}/versions/1/publish", headers=user_headers
    )
    assert response.status_code == 409
    assert response.json()["detail"]["code"] == "empty_map"


def test_publish_flow_and_supersede(api, user_headers):
    created = create_map(api, user_headers)
    assert put_registers(api, user_headers, created["id"], 1, [TEMPERATURE]).status_code == 200

    first = api.client.post(
        f"/register-maps/{created['id']}/versions/1/publish", headers=user_headers
    )
    assert first.status_code == 200
    assert first.json() == {"status": "published", "version": 1, "superseded_version": None}

    again = api.client.post(
        f"/register-maps/{created['id']}/versions/1/publish", headers=user_headers
    )
    assert again.status_code == 409
    assert again.json()["detail"]["code"] == "already_published"

    second = api.client.post(
        f"/register-maps/{created['id']}/versions", headers=user_headers
    )
    assert second.status_code == 201
    assert second.json()["version"] == 2

    assert put_registers(api, user_headers, created["id"], 2, [TEMPERATURE]).status_code == 200
    published = api.client.post(
        f"/register-maps/{created['id']}/versions/2/publish", headers=user_headers
    )
    assert published.status_code == 200
    assert published.json()["superseded_version"] == 1

    detail = api.client.get(f"/register-maps/{created['id']}", headers=user_headers).json()
    statuses = {item["version"]: item["status"] for item in detail["versions"]}
    assert statuses == {1: "superseded", 2: "published"}
    assert detail["published_version"] == 2


def test_published_version_is_immutable(api, user_headers):
    created = create_map(api, user_headers)
    put_registers(api, user_headers, created["id"], 1, [TEMPERATURE])
    api.client.post(
        f"/register-maps/{created['id']}/versions/1/publish", headers=user_headers
    )
    response = put_registers(api, user_headers, created["id"], 1, [TEMPERATURE])
    assert response.status_code == 409
    assert response.json()["detail"]["code"] == "version_immutable"


def test_publish_detects_overlap(api, user_headers):
    created = create_map(api, user_headers)
    registers = [
        dict(TEMPERATURE, data_type="bit", bit_offset=0, bit_length=4, name="A"),
        dict(TEMPERATURE, data_type="bit", bit_offset=2, bit_length=4, name="B"),
    ]
    assert put_registers(api, user_headers, created["id"], 1, registers).status_code == 200
    response = api.client.post(
        f"/register-maps/{created['id']}/versions/1/publish", headers=user_headers
    )
    assert response.status_code == 409
    detail = response.json()["detail"]
    assert detail["code"] == "overlap"
    assert detail["conflicts"] == [{"function": 3, "address": 0}]


def test_publish_rejects_address_out_of_range(api, user_headers):
    created = create_map(api, user_headers)
    version = api.store.maps[created["id"]]["versions"][0]
    version["registers"].append(
        {
            "id": "raw",
            "function": 3,
            "address": 65535,
            "data_type": "u32",
            "scale": 1,
            "unit": None,
            "access": "r",
            "name": "Raw",
            "description": None,
            "bit_offset": None,
            "bit_length": None,
        }
    )
    response = api.client.post(
        f"/register-maps/{created['id']}/versions/1/publish", headers=user_headers
    )
    assert response.status_code == 422
    assert response.json()["detail"]["code"] == "address_out_of_range"

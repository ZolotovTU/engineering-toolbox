from __future__ import annotations

from tests.test_maps import create_map
from tests.test_publish import TEMPERATURE, put_registers


def test_export_header_contains_defines(api, user_headers):
    created = create_map(api, user_headers, device="ACME CL-100")
    put_registers(api, user_headers, created["id"], 1, [TEMPERATURE])

    response = api.client.get(
        f"/register-maps/{created['id']}/versions/1/export/c-header",
        headers=user_headers,
    )
    assert response.status_code == 200
    assert response.headers["content-type"].startswith("text/x-c")
    body = response.text
    assert "#ifndef PROBE_ACME_CL_100_V1_H" in body
    assert "#define REG_TEMPERATURE_ADDR 0x0000u" in body
    assert "#define REG_TEMPERATURE_TYPE int16_t" in body
    assert "#define REG_TEMPERATURE_SCALE 0.1f" in body
    assert '#define REG_TEMPERATURE_UNIT "°C"' in body


def test_export_unknown_version_returns_404(api, user_headers):
    created = create_map(api, user_headers)
    response = api.client.get(
        f"/register-maps/{created['id']}/versions/9/export/c-header",
        headers=user_headers,
    )
    assert response.status_code == 404
    assert response.json()["detail"]["code"] == "map_not_found"


def test_export_deduplicates_macro_names(api, user_headers):
    created = create_map(api, user_headers)
    registers = [
        dict(TEMPERATURE, address=0, name="Temp"),
        dict(TEMPERATURE, address=1, name="Temp"),
    ]
    put_registers(api, user_headers, created["id"], 1, registers)
    response = api.client.get(
        f"/register-maps/{created['id']}/versions/1/export/c-header",
        headers=user_headers,
    )
    assert response.status_code == 200
    body = response.text
    assert "#define REG_TEMP_ADDR 0x0000u" in body
    assert "#define REG_TEMP_2_ADDR 0x0001u" in body

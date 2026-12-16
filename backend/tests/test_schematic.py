from __future__ import annotations

import base64
import struct
from datetime import UTC, datetime, timedelta

from deps import LlmInvalidOutput, LlmUnavailable


def png_bytes(width: int = 1, height: int = 1) -> bytes:
    """Minimal valid PNG header: enough for magic + IHDR dimension parsing."""
    signature = b"\x89PNG\r\n\x1a\n"
    ihdr = b"IHDR" + struct.pack(">II", width, height) + b"\x08\x06\x00\x00\x00"
    return signature + struct.pack(">I", len(ihdr) - 4) + ihdr + b"\x00\x00\x00\x00"


def png_b64(width: int = 1, height: int = 1) -> str:
    return base64.b64encode(png_bytes(width, height)).decode("ascii")


def payload(**overrides):
    body = {"image_base64": png_b64(), "media_type": "image/png"}
    body.update(overrides)
    return body


def test_schematic_requires_auth(api):
    response = api.client.post("/schematic-check", json=payload())
    assert response.status_code == 401
    assert response.json()["detail"]["code"] == "unauthorized"


def test_schematic_returns_findings_and_quota(api, user_headers):
    api.llm.vision_answer["findings"] = [
        {
            "severity": "warning",
            "category": "power",
            "title": "Нет блокировочного конденсатора",
            "detail": "Рядом с DA5 не видно конденсатора по питанию.",
            "location": "DA5, вывод 6",
            "suggestion": "Добавить 100 нФ между VDD и GND.",
            "confidence": 0.7,
        }
    ]
    api.llm.vision_answer["verdict"] = "needs_review"
    response = api.client.post(
        "/schematic-check",
        json=payload(focus="проверить питание"),
        headers=user_headers,
    )
    assert response.status_code == 200
    body = response.json()
    assert body["data"]["verdict"] == "needs_review"
    assert len(body["data"]["findings"]) == 1
    assert body["meta"]["model"] == "fake-vision"
    assert body["meta"]["quota"]["limit"] == 3
    assert body["meta"]["quota"]["used"] == 1
    assert body["meta"]["quota"]["tokens_used"] == 180
    assert api.llm.vision_calls == 1
    assert api.llm.last_vision_args["media_type"] == "image/png"
    assert "проверить питание" in api.llm.last_vision_args["user"]
    assert len(api.schematic.rows) == 1
    row = api.schematic.rows[0]
    assert row["status"] == "ok"
    assert row["findings_count"] == 1
    assert row["total_tokens"] == 180
    assert "image_base64" not in row
    assert "image_sha256" not in body["data"]


def test_schematic_quota_endpoint(api, user_headers):
    api.schematic.rows.append(
        {
            "user_id": api.anna_id,
            "status": "ok",
            "total_tokens": 500,
            "cost_rub": 0.01,
            "created_at": datetime.now(UTC).isoformat(),
        }
    )
    response = api.client.get("/schematic/quota", headers=user_headers)
    assert response.status_code == 200
    quota = response.json()["quota"]
    assert quota["used"] == 1
    assert quota["remaining"] == 2
    assert quota["tokens_used"] == 500
    assert quota["tokens_limit"] == 25_000


def test_schematic_rejects_invalid_base64(api, user_headers):
    response = api.client.post(
        "/schematic-check",
        json=payload(image_base64="not-base64-value!!!"),
        headers=user_headers,
    )
    assert response.status_code == 422
    assert response.json()["detail"]["code"] == "invalid_image"
    assert api.llm.vision_calls == 0


def test_schematic_rejects_unsupported_type(api, user_headers):
    response = api.client.post(
        "/schematic-check",
        json=payload(media_type="image/gif"),
        headers=user_headers,
    )
    assert response.status_code == 422
    assert api.llm.vision_calls == 0


def test_schematic_rejects_mismatched_magic(api, user_headers):
    response = api.client.post(
        "/schematic-check",
        json=payload(media_type="image/jpeg"),
        headers=user_headers,
    )
    assert response.status_code == 422
    assert response.json()["detail"]["code"] == "unsupported_type"


def test_schematic_rejects_too_many_pixels(api, user_headers):
    response = api.client.post(
        "/schematic-check",
        json=payload(image_base64=png_b64(4096, 4096)),
        headers=user_headers,
    )
    # 4096 * 4096 = 16.7 MP > 12 MP: the default settings must reject it.
    assert response.status_code == 422
    assert response.json()["detail"]["code"] == "too_large"


def test_schematic_rejects_too_long_side(api, user_headers):
    response = api.client.post(
        "/schematic-check",
        json=payload(image_base64=png_b64(4097, 1)),
        headers=user_headers,
    )
    assert response.status_code == 422
    assert response.json()["detail"]["code"] == "too_large"


def test_schematic_rejects_extra_fields(api, user_headers):
    response = api.client.post(
        "/schematic-check",
        json={**payload(), "unexpected": True},
        headers=user_headers,
    )
    assert response.status_code == 422


def test_schematic_validates_model_answer(api, user_headers):
    api.llm.vision_answer = {"summary": "ok", "verdict": "maybe"}
    response = api.client.post("/schematic-check", json=payload(), headers=user_headers)
    assert response.status_code == 503
    assert response.json()["detail"]["code"] == "ai_invalid_output"
    assert api.schematic.rows[-1]["status"] == "invalid_output"


def test_schematic_handles_invalid_json_and_provider_error(api, user_headers, other_headers):
    api.llm.vision_error = LlmInvalidOutput("model returned invalid JSON")
    response = api.client.post("/schematic-check", json=payload(), headers=user_headers)
    assert response.status_code == 503
    assert response.json()["detail"]["code"] == "ai_invalid_output"

    api.llm.vision_error = LlmUnavailable("provider down")
    response = api.client.post("/schematic-check", json=payload(), headers=other_headers)
    assert response.status_code == 503
    assert response.json()["detail"]["code"] == "ai_unavailable"
    assert api.schematic.rows[-1]["status"] == "unavailable"


def test_schematic_unexpected_llm_error_finalizes_reservation(api, user_headers):
    class BoomLlm:
        model = "fake-model"
        last_usage = None
        last_model = None

        def complete_vision_json(self, **_kwargs):
            raise RuntimeError("boom")

    api.client_app.app.dependency_overrides[api.client_app.get_llm] = lambda: BoomLlm()
    try:
        response = api.client.post("/schematic-check", json=payload(), headers=user_headers)
        assert response.status_code == 503
        assert response.json()["detail"]["code"] == "ai_unavailable"
        assert api.schematic.rows[-1]["status"] == "unavailable"
        quota = api.client.get("/schematic/quota", headers=user_headers).json()["quota"]
        assert quota["used"] == 0
        assert quota["tokens_used"] == 0
    finally:
        api.client_app.app.dependency_overrides[api.client_app.get_llm] = lambda: api.llm


def test_schematic_daily_quota_is_three(api, user_headers):
    for _ in range(3):
        api.schematic.rows.append(
            {
                "user_id": api.anna_id,
                "status": "ok",
                "total_tokens": 100,
                "cost_rub": 0.001,
                "created_at": (datetime.now(UTC) - timedelta(seconds=60)).isoformat(),
            }
        )
    response = api.client.post("/schematic-check", json=payload(), headers=user_headers)
    assert response.status_code == 429
    assert response.json()["detail"]["code"] == "quota_exceeded"
    assert response.json()["detail"]["quota"]["used"] == 3
    assert api.llm.vision_calls == 0


def test_schematic_rate_limited(api, user_headers):
    api.schematic.rows.append(
        {
            "user_id": api.anna_id,
            "status": "ok",
            "total_tokens": 10,
            "cost_rub": 0.0001,
            "created_at": datetime.now(UTC).isoformat(),
        }
    )
    response = api.client.post("/schematic-check", json=payload(), headers=user_headers)
    assert response.status_code == 429
    assert response.json()["detail"]["code"] == "rate_limited"


def test_schematic_daily_token_budget(api, user_headers):
    api.schematic.rows.append(
        {
            "user_id": api.anna_id,
            "status": "ok",
            "total_tokens": 24_500,
            "cost_rub": 0.1,
            "created_at": (datetime.now(UTC) - timedelta(seconds=60)).isoformat(),
        }
    )
    response = api.client.post("/schematic-check", json=payload(), headers=user_headers)
    assert response.status_code == 429
    assert response.json()["detail"]["code"] == "budget_exceeded"


def test_schematic_global_budget(api, user_headers):
    api.schematic.rows.append(
        {
            "user_id": "other-user",
            "status": "ok",
            "total_tokens": 1_000_000,
            "cost_rub": 1.0,
            "created_at": (datetime.now(UTC) - timedelta(seconds=60)).isoformat(),
        }
    )
    response = api.client.post("/schematic-check", json=payload(), headers=user_headers)
    assert response.status_code == 429
    assert response.json()["detail"]["code"] == "budget_exceeded"


def test_schematic_rejects_webp_invalid_headers_and_accepts_vp8():
    import pytest
    from schematic import ImageValidationError, parse_image_info

    bad_chunk = bytearray(30)
    bad_chunk[0:4] = b"RIFF"
    bad_chunk[8:12] = b"WEBP"
    bad_chunk[12:16] = b"XXXX"
    with pytest.raises(ImageValidationError) as error:
        parse_image_info(bytes(bad_chunk), "image/webp")
    assert error.value.code == "invalid_image"

    # VP8 lossy key frame header with start code and 320x240 dimensions.
    vp8 = bytearray(30)
    vp8[0:4] = b"RIFF"
    vp8[8:12] = b"WEBP"
    vp8[12:16] = b"VP8 "
    vp8[23:26] = b"\x9d\x01\x2a"
    vp8[26:28] = (320).to_bytes(2, "little")
    vp8[28:30] = (240).to_bytes(2, "little")
    info = parse_image_info(bytes(vp8), "image/webp")
    assert (info.width, info.height) == (320, 240)

    # VP8L lossless header.
    vp8l = bytearray(30)
    vp8l[0:4] = b"RIFF"
    vp8l[8:12] = b"WEBP"
    vp8l[12:16] = b"VP8L"
    vp8l[20] = 0x2F
    width_minus_1 = 99
    height_minus_1 = 49
    bits = width_minus_1 | (height_minus_1 << 14)
    vp8l[21:25] = bits.to_bytes(4, "little")
    info = parse_image_info(bytes(vp8l), "image/webp")
    assert (info.width, info.height) == (100, 50)


def test_schematic_rejects_truncated_and_bad_images():
    import pytest
    from schematic import ImageValidationError, validate_image
    from settings import Settings

    settings = Settings(schematic_max_image_bytes=100)
    with pytest.raises(ImageValidationError) as error:
        validate_image(base64.b64encode(b"x" * 101).decode(), "image/png", settings)
    assert error.value.code == "too_large"

    with pytest.raises(ImageValidationError) as error:
        validate_image(base64.b64encode(b"not an image").decode(), "image/png", settings)
    assert error.value.code == "invalid_image"

    jpeg_bad = b"\xff\xd8\xff\xe0\x00\x02\xff\xd9"
    with pytest.raises(ImageValidationError) as error:
        validate_image(
            base64.b64encode(jpeg_bad).decode(),
            "image/jpeg",
            Settings(schematic_max_image_bytes=1024),
        )
    assert error.value.code == "invalid_image"


def test_schematic_build_prompt_and_usage_helpers():
    from schematic import (
        build_user_prompt,
        estimate_cost_rub,
        estimate_input_tokens,
        token_usage,
    )
    from settings import Settings

    assert "внимание" in build_user_prompt("питание")
    assert "типовые" in build_user_prompt(None)
    assert token_usage(None) == (0, 0, 0)
    assert token_usage({"input_tokens": 3, "output_tokens": 4}) == (3, 4, 7)
    assert token_usage({"prompt_tokens": 1, "completion_tokens": 2, "total_tokens": 9}) == (1, 2, 9)
    assert token_usage({"input_tokens": "bad", "output_tokens": None}) == (0, 0, 0)
    assert estimate_input_tokens(1000, 1000) == 1200
    assert estimate_cost_rub(1_000_000, 1_000_000, Settings()) > 0


def test_schematic_accepts_jpeg_and_webp_dimensions():
    from schematic import parse_image_info

    # Minimal JPEG SOF0 header: FF D8 FF C0 len .. precision, height, width.
    jpeg = b"\xff\xd8\xff\xc0\x00\x0b\x08" + struct.pack(">HH", 480, 640) + b"\x01\x01\x11\x00"
    info = parse_image_info(jpeg, "image/jpeg")
    assert (info.width, info.height) == (640, 480)

    # VP8X WebP canvas: width-1 / height-1 stored as 24-bit little-endian.
    webp = bytearray(30)
    webp[0:4] = b"RIFF"
    webp[8:12] = b"WEBP"
    webp[12:16] = b"VP8X"
    webp[24:27] = (799).to_bytes(3, "little")
    webp[27:30] = (599).to_bytes(3, "little")
    info = parse_image_info(bytes(webp), "image/webp")
    assert (info.width, info.height) == (800, 600)

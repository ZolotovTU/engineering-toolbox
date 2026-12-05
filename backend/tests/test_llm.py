"""Unit tests for the real LLM adapter without network.

The contract tests use FakeLlm; these tests exercise the HTTP adapter's
retry, timeout and validation branches with a stub transport.
"""

from __future__ import annotations

import httpx
import pytest
from deps import LlmInvalidOutput, LlmUnavailable
from llm import PolzaLlmClient
from settings import Settings


class FakeResponse:
    def __init__(self, status_code=200, payload=None, headers=None):
        self.status_code = status_code
        self._payload = payload or {}
        self.headers = headers or {}

    def json(self):
        return self._payload


class FakeHttp:
    def __init__(self, responses):
        self.responses = list(responses)
        self.calls: list[tuple[str, dict]] = []

    def post(self, path, json=None, timeout=None):
        self.calls.append((path, json or {}))
        item = self.responses.pop(0)
        if isinstance(item, Exception):
            raise item
        return item


def make_settings(**overrides) -> Settings:
    values = {
        "polza_api_key": "test-key",
        "polza_base_url": "https://example.test/v1",
        "llm_model": "primary",
        "llm_fallback_model": "",
        "llm_max_tokens": 10,
        "ai_total_timeout_seconds": 5,
        "ai_max_attempts": 1,
        "embedding_model": "embedding",
        "embedding_dimensions": 3,
    }
    values.update(overrides)
    return Settings(**values)


def chat_response(content: str) -> FakeResponse:
    return FakeResponse(
        200,
        {
            "choices": [{"message": {"content": content}}],
            "usage": {"input_tokens": 1, "output_tokens": 2},
        },
    )


def test_complete_json_returns_parsed_dict():
    client = PolzaLlmClient(
        make_settings(),
        http=FakeHttp([chat_response('{"answer": "ok"}')]),
    )
    result = client.complete_json(system="s", user="u", schema={}, name="n")
    assert result == {"answer": "ok"}
    assert client.last_model == "primary"
    assert client.last_usage == {"input_tokens": 1, "output_tokens": 2}


def test_complete_json_retries_invalid_json_then_succeeds():
    http = FakeHttp(
        [
            chat_response("not json"),
            chat_response('{"answer": "ok"}'),
        ]
    )
    client = PolzaLlmClient(
        make_settings(ai_max_attempts=2, llm_fallback_model="fallback"),
        http=http,
    )
    result = client.complete_json(system="s", user="u", schema={}, name="n")
    assert result == {"answer": "ok"}
    assert len(http.calls) == 2
    assert http.calls[1][1]["model"] == "fallback"


@pytest.mark.parametrize(
    "responses",
    [
        [chat_response("")],
        [chat_response("[]")],
    ],
)
def test_complete_json_rejects_empty_or_non_object(responses):
    client = PolzaLlmClient(make_settings(), http=FakeHttp(responses))
    with pytest.raises(LlmUnavailable):
        client.complete_json(system="s", user="u", schema={}, name="n")


def test_complete_json_rejects_auth_error_without_retry():
    http = FakeHttp([FakeResponse(401)])
    client = PolzaLlmClient(make_settings(), http=http)
    with pytest.raises(LlmUnavailable):
        client.complete_json(system="s", user="u", schema={}, name="n")
    assert len(http.calls) == 1


def test_complete_json_wraps_network_error():
    client = PolzaLlmClient(
        make_settings(),
        http=FakeHttp([httpx.ConnectError("boom")]),
    )
    with pytest.raises(LlmUnavailable):
        client.complete_json(system="s", user="u", schema={}, name="n")


def test_complete_json_requires_model():
    client = PolzaLlmClient(make_settings(llm_model=""), http=FakeHttp([]))
    with pytest.raises(LlmUnavailable):
        client.complete_json(system="s", user="u", schema={}, name="n")


def test_embed_returns_vectors_and_usage():
    http = FakeHttp(
        [
            FakeResponse(
                200,
                {
                    "data": [{"embedding": [0.1, 0.2, 0.3]}],
                    "usage": {"prompt_tokens": 2},
                },
            )
        ]
    )
    client = PolzaLlmClient(make_settings(), http=http)
    assert client.embed(["x"]) == [[0.1, 0.2, 0.3]]
    assert client.last_embed_usage == {"prompt_tokens": 2}


def test_embed_rejects_dimension_mismatch():
    client = PolzaLlmClient(
        make_settings(),
        http=FakeHttp([FakeResponse(200, {"data": [{"embedding": [0.1, 0.2]}]})]),
    )
    with pytest.raises(LlmInvalidOutput):
        client.embed(["x"])


def test_embed_rejects_http_error():
    client = PolzaLlmClient(
        make_settings(),
        http=FakeHttp([FakeResponse(400)]),
    )
    with pytest.raises(LlmUnavailable):
        client.embed(["x"])


def test_embed_requires_model():
    client = PolzaLlmClient(
        make_settings(embedding_model=""),
        http=FakeHttp([]),
    )
    with pytest.raises(LlmUnavailable):
        client.embed(["x"])

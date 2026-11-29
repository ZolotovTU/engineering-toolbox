from __future__ import annotations

from deps import LlmUnavailable

QUESTION = "Какие биты задают режим вывода?"


def ask(api, headers, question: str = QUESTION):
    return api.client.post("/assist", json={"question": question}, headers=headers)


def test_assist_returns_answer_with_citations(api, user_headers):
    response = ask(api, user_headers)
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["data"]["answer"]
    assert body["data"]["insufficient_context"] is False
    assert body["data"]["citations"][0]["chunk_id"].endswith("gpio-crl:0")
    assert body["data"]["citations"][0]["source_url"] == "https://example.test/gpio"
    assert body["meta"]["origin"] == "snapshot"
    assert api.llm.complete_calls == 1
    assert api.rag.logs[-1]["status"] == "ok"


def test_assist_rejects_citation_outside_context(api, user_headers):
    api.llm.answer["citations"] = ["unknown-chunk"]
    response = ask(api, user_headers)
    assert response.status_code == 503
    assert response.json()["detail"]["code"] == "ai_invalid_output"
    assert api.rag.logs[-1]["status"] == "invalid_output"


def test_assist_without_sources_does_not_call_llm(api, user_headers):
    api.rag.fragments = []
    response = ask(api, user_headers)
    assert response.status_code == 200
    body = response.json()
    assert body["data"]["insufficient_context"] is True
    assert body["data"]["citations"] == []
    assert api.llm.complete_calls == 0
    assert api.rag.logs[-1]["status"] == "no_sources"


def test_assist_is_rate_limited(api, user_headers):
    api.rag.recent = 20
    response = ask(api, user_headers)
    assert response.status_code == 429
    assert response.json()["detail"]["code"] == "rate_limited"
    assert api.llm.embed_calls == 0


def test_assist_reports_provider_failure(api, user_headers):
    api.llm.error = LlmUnavailable("provider down")
    response = ask(api, user_headers)
    assert response.status_code == 503
    assert response.json()["detail"]["code"] == "ai_unavailable"
    assert api.rag.logs[-1]["status"] == "unavailable"


def test_assist_rejects_fact_missing_in_citations(api, user_headers):
    api.llm.answer["answer"] = "Режим задают биты 0xFFFF."
    response = ask(api, user_headers)
    assert response.status_code == 503
    assert response.json()["detail"]["code"] == "ai_invalid_output"


def test_ai_health_reports_configuration(api, user_headers):
    response = api.client.get("/ai/health", headers=user_headers)
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["ok"] is True
    assert body["dimensions"] == 1536


def test_assist_requires_session(api):
    response = api.client.post("/assist", json={"question": QUESTION})
    assert response.status_code == 401


def test_assist_uses_catalog_for_reference_questions(api, user_headers):
    api.rag.fragments = []
    api.rag.catalog_items = [
        {
            "id": "0805",
            "kind": "package",
            "code": "0805",
            "title": "SMD 0805 (2012 metric)",
            "summary": "Корпус 2.0 × 1.25 мм",
            "data": {"body_mm": [2.0, 1.25]},
            "tags": ["smd"],
            "source_url": "https://example.test/0805",
            "version": 1,
            "published": True,
        }
    ]
    api.llm.answer = {
        "answer": "Корпус 0805: 2.0 × 1.25 мм.",
        "citations": ["catalog:0805"],
        "needs_clarification": False,
        "insufficient_context": False,
    }

    response = ask(api, user_headers, "SMD 0805 размер в мм")
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["data"]["citations"][0]["library_id"] == "/probe/catalog"
    assert body["data"]["citations"][0]["source_url"] == "https://example.test/0805"
    assert api.llm.complete_calls == 1

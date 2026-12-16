"""OpenAI-compatible LLM adapter for polza.ai: JSON schema + embeddings.

Secrets stay here; the browser never sees the key. Every call is bounded by the
total deadline and the attempt budget from settings.
"""

from __future__ import annotations

import json
import random
import time
from typing import Any, Protocol

import httpx
from deps import LlmInvalidOutput, LlmUnavailable
from settings import Settings


class LlmClient(Protocol):
    model: str

    def complete_json(
        self, *, system: str, user: str, schema: dict[str, Any], name: str
    ) -> dict[str, Any]: ...

    def complete_vision_json(
        self,
        *,
        system: str,
        user: str,
        schema: dict[str, Any],
        name: str,
        image_base64: str,
        media_type: str,
    ) -> dict[str, Any]: ...

    def embed(self, texts: list[str]) -> list[list[float]]: ...


class PolzaLlmClient:
    def __init__(self, settings: Settings, http: httpx.Client | None = None) -> None:
        self._settings = settings
        self._base_url = settings.polza_base_url.rstrip("/")
        self._key = settings.polza_api_key.strip()
        self._http = http or httpx.Client(
            base_url=self._base_url,
            headers={
                "Authorization": f"Bearer {self._key}",
                "Content-Type": "application/json",
            },
            timeout=settings.ai_total_timeout_seconds,
        )
        self.model = settings.llm_model
        self.last_usage: dict[str, Any] | None = None
        self.last_embed_usage: dict[str, Any] | None = None
        self.last_model: str | None = None

    # ---------------------------------------------------------------- chat

    def complete_json(
        self, *, system: str, user: str, schema: dict[str, Any], name: str
    ) -> dict[str, Any]:
        primary = self._settings.llm_model
        fallback = self._settings.llm_fallback_model
        if not primary:
            raise LlmUnavailable("LLM_MODEL is not configured")

        attempts = max(1, self._settings.ai_max_attempts)
        plan = [primary] * max(1, attempts - 1)
        if fallback:
            plan.append(fallback)

        deadline = time.monotonic() + self._settings.ai_total_timeout_seconds
        last_error: Exception | None = None

        for model in plan:
            remaining = deadline - time.monotonic()
            if remaining <= 1:
                break
            body = {
                "model": model,
                "max_tokens": self._settings.llm_max_tokens,
                "temperature": 0,
                "messages": [
                    {"role": "system", "content": system},
                    {"role": "user", "content": user},
                ],
                "response_format": {
                    "type": "json_schema",
                    "json_schema": {"name": name, "strict": True, "schema": schema},
                },
            }
            try:
                response = self._http.post(
                    "/chat/completions",
                    json=body,
                    timeout=httpx.Timeout(min(remaining, 8.0), connect=min(5.0, remaining)),
                )
            except httpx.HTTPError as exc:
                last_error = exc
                continue

            if response.status_code in {401, 403}:
                raise LlmUnavailable("provider rejected the API key")
            if response.status_code == 429 or response.status_code >= 500:
                self._sleep(response, deadline)
                last_error = LlmUnavailable(f"provider HTTP {response.status_code}")
                continue
            if response.status_code != 200:
                last_error = LlmUnavailable(f"provider HTTP {response.status_code}")
                continue

            payload = response.json()
            choice = (payload.get("choices") or [{}])[0]
            content = (choice.get("message") or {}).get("content") or ""
            if not content.strip():
                last_error = LlmInvalidOutput("model returned empty content")
                continue
            try:
                parsed = json.loads(content)
            except ValueError:
                last_error = LlmInvalidOutput("model returned invalid JSON")
                continue
            if not isinstance(parsed, dict):
                last_error = LlmInvalidOutput("model returned non-object JSON")
                continue
            self.last_usage = payload.get("usage") or {}
            self.last_model = model
            return parsed

        raise LlmUnavailable(str(last_error) if last_error else "all attempts failed")

    # ------------------------------------------------------------ vision

    def complete_vision_json(
        self,
        *,
        system: str,
        user: str,
        schema: dict[str, Any],
        name: str,
        image_base64: str,
        media_type: str,
    ) -> dict[str, Any]:
        primary = self._settings.schematic_model
        fallback = self._settings.schematic_fallback_model
        if not primary:
            raise LlmUnavailable("SCHEMATIC_MODEL is not configured")

        # One primary attempt plus one fallback: at most two model calls.
        plan = [primary] + ([fallback] if fallback and fallback != primary else [])
        deadline = time.monotonic() + max(20, min(self._settings.schematic_timeout_seconds, 50))
        last_error: Exception | None = None

        for model in plan:
            remaining = deadline - time.monotonic()
            if remaining <= 1:
                break
            body = {
                "model": model,
                "max_tokens": self._settings.schematic_max_tokens,
                "temperature": 0,
                "messages": [
                    {"role": "system", "content": system},
                    {
                        "role": "user",
                        "content": [
                            {"type": "text", "text": user},
                            {
                                "type": "image_url",
                                "image_url": {"url": f"data:{media_type};base64,{image_base64}"},
                            },
                        ],
                    },
                ],
                "response_format": {
                    "type": "json_schema",
                    "json_schema": {"name": name, "strict": True, "schema": schema},
                },
            }
            effort = self._settings.schematic_reasoning_effort.strip()
            if effort:
                body["reasoning_effort"] = effort
            try:
                response = self._http.post(
                    "/chat/completions",
                    json=body,
                    timeout=httpx.Timeout(min(remaining, 35.0), connect=min(5.0, remaining)),
                )
            except httpx.HTTPError as exc:
                last_error = exc
                continue

            if response.status_code in {401, 403}:
                raise LlmUnavailable("provider rejected the API key")
            if response.status_code == 429 or response.status_code >= 500:
                self._sleep(response, deadline)
                last_error = LlmUnavailable(f"provider HTTP {response.status_code}")
                continue
            if response.status_code != 200:
                last_error = LlmUnavailable(f"provider HTTP {response.status_code}")
                continue

            try:
                payload = response.json()
            except ValueError:
                last_error = LlmInvalidOutput("provider returned non-JSON body")
                continue
            if not isinstance(payload, dict):
                last_error = LlmInvalidOutput("provider returned non-object body")
                continue
            choices = payload.get("choices")
            choice = choices[0] if isinstance(choices, list) and choices else None
            message = choice.get("message") if isinstance(choice, dict) else None
            content = message.get("content") if isinstance(message, dict) else None
            if not isinstance(content, str) or not content.strip():
                last_error = LlmInvalidOutput("model returned empty content")
                continue
            try:
                parsed = json.loads(content)
            except ValueError:
                last_error = LlmInvalidOutput("model returned invalid JSON")
                continue
            if not isinstance(parsed, dict):
                last_error = LlmInvalidOutput("model returned non-object JSON")
                continue
            self.last_usage = payload.get("usage") or {}
            self.last_model = model
            return parsed

        if isinstance(last_error, LlmInvalidOutput):
            raise last_error
        raise LlmUnavailable(str(last_error) if last_error else "all attempts failed")

    @staticmethod
    def _sleep(response: httpx.Response, deadline: float) -> None:
        retry_after = response.headers.get("retry-after")
        try:
            delay = float(retry_after) if retry_after else 0.4
        except ValueError:
            delay = 0.4
        delay = min(delay, 2.0) * (0.75 + random.random() * 0.5)
        pause = min(delay, max(0.0, deadline - time.monotonic() - 0.5))
        if pause > 0:
            time.sleep(pause)

    # ---------------------------------------------------------- embeddings

    def embed(self, texts: list[str]) -> list[list[float]]:
        model = self._settings.embedding_model
        if not model:
            raise LlmUnavailable("EMBEDDING_MODEL is not configured")

        deadline = time.monotonic() + self._settings.ai_total_timeout_seconds
        last_error: Exception | None = None

        for _ in range(max(1, self._settings.ai_max_attempts)):
            remaining = deadline - time.monotonic()
            if remaining <= 1:
                break
            try:
                response = self._http.post(
                    "/embeddings",
                    json={"model": model, "input": texts},
                    timeout=httpx.Timeout(min(remaining, 8.0), connect=min(5.0, remaining)),
                )
            except httpx.HTTPError as exc:
                last_error = exc
                continue

            if response.status_code in {401, 403}:
                raise LlmUnavailable("provider rejected the API key")
            if response.status_code == 429 or response.status_code >= 500:
                self._sleep(response, deadline)
                last_error = LlmUnavailable(f"provider HTTP {response.status_code}")
                continue
            if response.status_code != 200:
                raise LlmUnavailable(f"embeddings HTTP {response.status_code}")

            payload = response.json()
            items = payload.get("data") or []
            self.last_embed_usage = payload.get("usage") or {}
            vectors = [item.get("embedding") for item in items]
            expected = self._settings.embedding_dimensions
            if len(vectors) != len(texts) or any(
                not isinstance(vector, list) or len(vector) != expected for vector in vectors
            ):
                raise LlmInvalidOutput(f"embedding dimension mismatch (expected {expected})")
            return vectors  # type: ignore[return-value]

        raise LlmUnavailable(str(last_error) if last_error else "embeddings failed")

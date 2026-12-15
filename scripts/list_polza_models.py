"""List polza.ai model IDs matching Haiku/GLM. Never prints the key."""

from __future__ import annotations

from pathlib import Path

import httpx

env_path = Path(__file__).resolve().parents[1] / "backend" / ".env"
values: dict[str, str] = {}
for line in env_path.read_text(encoding="utf-8-sig").splitlines():
    key, separator, value = line.partition("=")
    if separator:
        values[key.strip()] = value.strip()

api_key = values.get("POLZA_API_KEY", "")
if not api_key:
    raise SystemExit("POLZA_API_KEY is missing in backend/.env")

response = httpx.get(
    "https://polza.ai/api/v1/models",
    headers={"Authorization": f"Bearer {api_key}"},
    timeout=30.0,
)
response.raise_for_status()
payload = response.json()
items = payload.get("data") or payload.get("models") or payload
for item in items:
    model_id = str(item.get("id") or item.get("name") or "")
    lowered = model_id.lower()
    if any(token in lowered for token in ("haiku", "glm", "claude", "z-ai")):
        print(model_id)

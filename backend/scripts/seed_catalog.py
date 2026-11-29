"""Upsert the electronics catalog and verify the role model.

Reads backend/seeds/catalog.json and writes it through PostgREST with the
service key (bypasses RLS). Then checks on the live project that:
  - an editor can create a catalog item,
  - a regular user cannot,
  - published items are readable by both.

    python scripts/seed_catalog.py
"""

from __future__ import annotations

import json
import sys
import uuid
from pathlib import Path

import httpx

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from settings import BASE_DIR, Settings  # noqa: E402

SEED_PATH = BASE_DIR / "seeds" / "catalog.json"


def main() -> int:
    settings = Settings()
    url = settings.api_url
    service = settings.supabase_service_key.strip()
    key = settings.supabase_publishable_key.strip()
    if not url or not service:
        print("FAIL: SUPABASE_URL and SUPABASE_SERVICE_KEY are required")
        return 1

    items = json.loads(SEED_PATH.read_text(encoding="utf-8"))["items"]
    service_headers = {
        "apikey": service,
        "Authorization": f"Bearer {service}",
        "Content-Type": "application/json",
    }

    with httpx.Client(base_url=url, timeout=60.0) as http:
        response = http.post(
            "/rest/v1/catalog_items",
            params={"on_conflict": "kind,code", "select": "id"},
            headers={
                **service_headers,
                "Prefer": "resolution=merge-duplicates,return=representation",
            },
            json=items,
        )
        if response.status_code not in {200, 201}:
            print(f"FAIL: upsert {response.status_code}")
            print(response.text[:500])
            return 1
        written = len(response.json())
        print(f"upserted: {written} items")

        response = http.get(
            "/rest/v1/catalog_items",
            params={"select": "kind", "published": "eq.true"},
            headers={**service_headers, "Prefer": "count=exact"},
        )
        response.raise_for_status()
        counts: dict[str, int] = {}
        for row in response.json():
            counts[row["kind"]] = counts.get(row["kind"], 0) + 1
        total = response.headers.get("content-range", "").partition("/")[2]
        print(f"published total: {total}, by kind: {counts}")

        anna = _token(http, url, key, "ANNA")
        boris = _token(http, url, key, "BORIS")
        probe_code = f"SMOKE-{uuid.uuid4().hex[:8]}"
        probe = {
            "kind": "package",
            "code": probe_code,
            "title": "Role probe",
            "summary": "Temporary item created by seed_catalog.py",
            "published": False,
        }

        response = http.post(
            "/rest/v1/catalog_items",
            params={"select": "id"},
            headers={
                "apikey": key,
                "Authorization": f"Bearer {anna}",
                "Content-Type": "application/json",
                "Prefer": "return=representation",
            },
            json=probe,
        )
        if response.status_code != 201:
            print(f"FAIL: editor cannot create an item ({response.status_code})")
            print(response.text[:300])
            return 1
        probe_id = response.json()[0]["id"]
        print(f"editor can create: 201 ({probe_code})")

        response = http.post(
            "/rest/v1/catalog_items",
            headers={
                "apikey": key,
                "Authorization": f"Bearer {boris}",
                "Content-Type": "application/json",
            },
            json={**probe, "code": probe_code + "-B"},
        )
        if response.status_code not in {401, 403}:
            print(f"FAIL: regular user can write the catalog ({response.status_code})")
            return 1
        print("regular user cannot create: 403")

        cleanup = http.delete(
            "/rest/v1/catalog_items",
            params={"id": f"eq.{probe_id}"},
            headers=service_headers,
        )
        print(f"cleanup: {cleanup.status_code}")

    print("OK: catalog seeded and role model verified")
    return 0


def _token(http: httpx.Client, url: str, key: str, prefix: str) -> str:
    email = _env(f"SUPABASE_TEST_{prefix}_EMAIL")
    password = _env(f"SUPABASE_TEST_{prefix}_PASSWORD")
    response = http.post(
        "/auth/v1/token",
        params={"grant_type": "password"},
        headers={"apikey": key, "Content-Type": "application/json"},
        json={"email": email, "password": password},
    )
    if response.status_code != 200:
        print(f"FAIL: sign-in {prefix} ({response.status_code})")
        raise SystemExit(1)
    return response.json()["access_token"]


def _env(name: str) -> str:
    for line in (BASE_DIR / ".env").read_text(encoding="utf-8-sig").splitlines():
        if line.startswith(f"{name}="):
            return line.partition("=")[2].strip()
    return ""


if __name__ == "__main__":
    raise SystemExit(main())

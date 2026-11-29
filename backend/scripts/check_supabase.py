"""Smoke-check a Supabase project without printing secrets.

Run from the backend folder:

    python scripts/check_supabase.py

Checks:
1. Project reachable and the publishable key is valid (Auth settings).
2. Every table exists and is not readable by `anon`.
3. Every RPC exists and is not executable by `anon` (Supabase default
   privileges grant EXECUTE to anon unless it is revoked explicitly).
"""

from __future__ import annotations

import sys
import uuid
from pathlib import Path

import httpx

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from settings import Settings  # noqa: E402

TABLES = [
    "profiles",
    "catalog_items",
    "register_maps",
    "register_map_versions",
    "registers",
    "doc_sources",
    "doc_chunks",
    "qa_runs",
]

RPCS = [
    ("publish_register_map_version", {"p_map_id": str(uuid.UUID(int=0)), "p_version": 1}),
    ("create_register_map_version", {"p_map_id": str(uuid.UUID(int=0))}),
    ("match_doc_chunks", {"query_vec": "[]", "model_id": "probe"}),
]


def mask(url: str) -> str:
    if not url:
        return "<empty>"
    return url.split("://", 1)[-1]


def main() -> int:
    settings = Settings()
    url = settings.api_url
    key = settings.supabase_publishable_key.strip()
    failures: list[str] = []

    print(f"url: {mask(url)}")
    print(f"publishable key: {'set' if key else 'EMPTY'}")
    print(f"service key: {'set' if settings.supabase_service_key.strip() else 'empty'}")
    if not url or not key:
        print("FAIL: SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY are required")
        return 1

    with httpx.Client(
        base_url=url, headers={"apikey": key, "Accept": "application/json"}, timeout=15.0
    ) as http:
        response = http.get("/auth/v1/settings")
        print(f"auth settings: {response.status_code}")
        if response.status_code != 200:
            print("FAIL: auth endpoint is not reachable with this key")
            return 1

        for table in TABLES:
            response = http.get(f"/rest/v1/{table}", params={"select": "*", "limit": "1"})
            code = _error_code(response)
            print(f"table {table} as anon: {response.status_code} {code}")
            if response.status_code == 404 or code in {"PGRST205", "42P01"}:
                failures.append(f"{table}: table is missing (migration not applied)")
            elif response.status_code == 200:
                failures.append(f"{table}: anon can read the table")

        for name, payload in RPCS:
            response = http.post(f"/rest/v1/rpc/{name}", json=payload)
            code = _error_code(response)
            print(f"rpc {name} as anon: {response.status_code} {code}")
            if response.status_code == 404 or code == "42883":
                failures.append(f"{name}: function is missing")
            elif response.status_code not in {401, 403}:
                failures.append(f"{name}: anon can execute the function")

    if failures:
        print("FAIL:")
        for item in failures:
            print(f"  - {item}")
        print("Hint: run supabase/migrations/0002_harden_grants.sql")
        return 1

    print("OK: schema is applied, anon has no table or RPC access")
    return 0


def _error_code(response: httpx.Response) -> str:
    try:
        payload = response.json()
    except ValueError:
        return ""
    if isinstance(payload, dict):
        return str(payload.get("code") or "")[:20]
    return ""


if __name__ == "__main__":
    raise SystemExit(main())

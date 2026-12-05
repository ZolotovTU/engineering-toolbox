"""End-to-end smoke test against the real Supabase project.

Runs the API in-process (TestClient) with real clients: real Auth, real
PostgREST, real RPC. Creates a map, fills registers, publishes it, exports the
C header, checks isolation for the second user, then removes the map with the
service key.

    python scripts/smoke_api.py
"""

from __future__ import annotations

import sys
import uuid
from pathlib import Path

import httpx
from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from main import app  # noqa: E402
from settings import Settings  # noqa: E402

REGISTERS = [
    {
        "function": 3,
        "address": 0,
        "data_type": "s16",
        "scale": 0.1,
        "unit": "°C",
        "access": "r",
        "name": "Temperature",
    },
    {
        "function": 3,
        "address": 1,
        "data_type": "u16",
        "scale": 0.1,
        "unit": "%",
        "access": "r",
        "name": "Humidity",
    },
    {
        "function": 3,
        "address": 2,
        "data_type": "bit",
        "bit_offset": 0,
        "bit_length": 1,
        "access": "r",
        "name": "Alarm",
    },
]


def sign_in(url: str, key: str, email: str, password: str) -> str:
    response = httpx.post(
        f"{url}/auth/v1/token",
        params={"grant_type": "password"},
        headers={"apikey": key, "Content-Type": "application/json"},
        json={"email": email, "password": password},
        timeout=20.0,
    )
    assert response.status_code == 200, (
        f"sign-in failed: {response.status_code} {response.text[:200]}"
    )
    return response.json()["access_token"]


def main() -> int:
    settings = Settings()
    url = settings.api_url
    key = settings.supabase_publishable_key.strip()
    service = settings.supabase_service_key.strip()
    anna = sign_in(url, key, *_creds("ANNA"))
    boris = sign_in(url, key, *_creds("BORIS"))

    client = TestClient(app)
    auth = {"Authorization": f"Bearer {anna}"}
    other = {"Authorization": f"Bearer {boris}"}
    steps: list[str] = []

    def check(label: str, response, expected: int) -> dict | list | None:
        if response.status_code != expected:
            print(f"FAIL {label}: {response.status_code} (expected {expected})")
            print(response.text[:400])
            raise SystemExit(1)
        steps.append(f"ok   {label}: {response.status_code}")
        return (
            response.json()
            if response.content and "json" in response.headers.get("content-type", "")
            else None
        )

    check("GET /health", client.get("/health"), 200)
    me = check("GET /me", client.get("/me", headers=auth), 200)
    map_id = None
    try:
        created = check(
            "POST /register-maps",
            client.post(
                "/register-maps",
                headers=auth,
                json={
                    "device": "PROBE smoke CL-100",
                    "vendor": "ACME",
                    "model": "CL-100",
                    "slave_id": 1,
                    "description": "Created by scripts/smoke_api.py",
                    "visibility": "private",
                },
            ),
            201,
        )
        map_id = created["id"]
        steps.append(f"     map id: {map_id}, versions: {created.get('versions')}")

        check(
            "PUT registers",
            client.put(
                f"/register-maps/{map_id}/versions/1/registers",
                headers=auth,
                json={"registers": REGISTERS},
            ),
            200,
        )
        detail = check("GET map", client.get(f"/register-maps/{map_id}", headers=auth), 200)
        steps.append(f"     register_count: {detail['versions'][0]['register_count']}")

        header = client.get(f"/register-maps/{map_id}/versions/1/export/c-header", headers=auth)
        if header.status_code != 200 or "REG_TEMPERATURE_ADDR" not in header.text:
            print(f"FAIL export: {header.status_code}")
            print(header.text[:400])
            return 1
        steps.append("ok   export C header: 200")

        published = check(
            "POST publish",
            client.post(f"/register-maps/{map_id}/versions/1/publish", headers=auth),
            200,
        )
        steps.append(f"     publish result: {published}")

        version2 = check(
            "POST version 2",
            client.post(f"/register-maps/{map_id}/versions", headers=auth),
            201,
        )
        steps.append(f"     version 2 based on {version2.get('based_on')}")

        detail = check(
            "GET map after publish", client.get(f"/register-maps/{map_id}", headers=auth), 200
        )
        statuses = {item["version"]: item["status"] for item in detail["versions"]}
        if statuses != {1: "published", 2: "draft"}:
            print(f"FAIL statuses: {statuses}")
            return 1
        steps.append(f"     statuses: {statuses}, published_version={detail['published_version']}")

        check(
            "DELETE published map is blocked",
            client.delete(f"/register-maps/{map_id}", headers=auth),
            409,
        )
        check("GET catalog", client.get("/catalog", headers=auth), 200)
        check("GET doc-sources", client.get("/doc-sources", headers=auth), 200)
        check(
            "Boris cannot read private map",
            client.get(f"/register-maps/{map_id}", headers=other),
            404,
        )

        # Catalog: draft visibility, role checks and DELETE semantics.
        probe_code = f"smoke-{uuid.uuid4().hex[:8]}"
        draft = check(
            "POST /catalog draft",
            client.post(
                "/catalog",
                headers=auth,
                json={
                    "kind": "note",
                    "code": probe_code,
                    "title": "Smoke draft",
                    "summary": "Created by scripts/smoke_api.py",
                    "published": False,
                },
            ),
            201,
        )
        item_id = draft["id"]
        try:
            anna_list = check(
                "editor list sees draft",
                client.get(f"/catalog?query={probe_code}", headers=auth),
                200,
            )
            if anna_list["total"] != 1:
                print(f"FAIL editor list: {anna_list}")
                return 1
            boris_list = check(
                "user list hides draft",
                client.get(f"/catalog?query={probe_code}", headers=other),
                200,
            )
            if boris_list["total"] != 0:
                print(f"FAIL user list: {boris_list}")
                return 1
            check(
                "user GET draft is hidden",
                client.get(f"/catalog/{item_id}", headers=other),
                404,
            )
            published = check(
                "find published item",
                client.get("/catalog?kind=package&query=0603", headers=auth),
                200,
            )
            if published["items"]:
                check(
                    "PATCH published item by user is forbidden",
                    client.patch(
                        f"/catalog/{published['items'][0]['id']}",
                        headers=other,
                        json={"title": "nope"},
                    ),
                    403,
                )
            check(
                "PATCH by editor",
                client.patch(f"/catalog/{item_id}", headers=auth, json={"title": "Smoke draft v2"}),
                200,
            )
            check(
                "DELETE missing catalog item",
                client.delete(f"/catalog/{uuid.uuid4()}", headers=auth),
                404,
            )
            check(
                "DELETE by editor is forbidden (admin only)",
                client.delete(f"/catalog/{item_id}", headers=auth),
                403,
            )
        finally:
            if service:
                cleanup_item = httpx.delete(
                    f"{url}/rest/v1/catalog_items",
                    params={"id": f"eq.{item_id}"},
                    headers={"apikey": service, "Authorization": f"Bearer {service}"},
                    timeout=20.0,
                )
                steps.append(f"catalog cleanup: {cleanup_item.status_code}")
    finally:
        if map_id and service:
            cleanup = httpx.delete(
                f"{url}/rest/v1/register_maps",
                params={"id": f"eq.{map_id}"},
                headers={"apikey": service, "Authorization": f"Bearer {service}"},
                timeout=20.0,
            )
            steps.append(f"cleanup: {cleanup.status_code}")

    print(f"user: {me['email']}")
    print("\n".join(steps))
    print("OK: end-to-end scenario passed")
    return 0


def _creds(prefix: str) -> tuple[str, str]:
    email = _env(f"SUPABASE_TEST_{prefix}_EMAIL")
    password = _env(f"SUPABASE_TEST_{prefix}_PASSWORD")
    if not email or not password:
        print(f"FAIL: SUPABASE_TEST_{prefix}_* is not set")
        raise SystemExit(1)
    return email, password


def _env(name: str) -> str:
    for line in (
        (Path(__file__).resolve().parents[1] / ".env").read_text(encoding="utf-8-sig").splitlines()
    ):
        if line.startswith(f"{name}="):
            return line.partition("=")[2].strip()
    return ""


if __name__ == "__main__":
    raise SystemExit(main())

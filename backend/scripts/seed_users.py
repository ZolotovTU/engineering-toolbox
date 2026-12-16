"""Create the four test accounts and grant the editor role (idempotent).

Requires SUPABASE_SERVICE_KEY in backend/.env. Passwords are generated locally
and written to .env; they are never printed.

    python scripts/seed_users.py
"""

from __future__ import annotations

import secrets
import sys
from pathlib import Path

import httpx

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from settings import BASE_DIR, Settings  # noqa: E402

USERS = [
    {
        "email_env": "SUPABASE_TEST_ANNA_EMAIL",
        "password_env": "SUPABASE_TEST_ANNA_PASSWORD",
        "email": "anna@example.test",
        "role": "editor",
    },
    {
        "email_env": "SUPABASE_TEST_BORIS_EMAIL",
        "password_env": "SUPABASE_TEST_BORIS_PASSWORD",
        "email": "boris@example.test",
        "role": "user",
    },
    {
        "email_env": "SUPABASE_TEST_PAVEL_EMAIL",
        "password_env": "SUPABASE_TEST_PAVEL_PASSWORD",
        "email": "pavel@example.test",
        "role": "user",
    },
    {
        "email_env": "SUPABASE_TEST_ELENA_EMAIL",
        "password_env": "SUPABASE_TEST_ELENA_PASSWORD",
        "email": "elena@example.test",
        "role": "user",
    },
]


def main() -> int:
    settings = Settings()
    service_key = settings.supabase_service_key.strip()
    if not settings.supabase_url or not service_key:
        print("FAIL: SUPABASE_URL and SUPABASE_SERVICE_KEY are required")
        print("Add the service_role/secret key to backend/.env (never to the frontend).")
        return 1

    env_updates: dict[str, str] = {}
    headers = {
        "apikey": service_key,
        "Authorization": f"Bearer {service_key}",
        "Content-Type": "application/json",
        "Accept": "application/json",
    }

    with httpx.Client(base_url=settings.api_url, headers=headers, timeout=30.0) as http:
        existing = _list_users(http)
        for spec in USERS:
            email = _env_value(spec["email_env"]) or spec["email"]
            password = _env_value(spec["password_env"])
            user = existing.get(email.lower())

            if user is None:
                password = password or secrets.token_urlsafe(18)
                response = http.post(
                    "/auth/v1/admin/users",
                    json={"email": email, "password": password, "email_confirm": True},
                )
                if response.status_code not in {200, 201}:
                    print(f"FAIL: cannot create {email}: {response.status_code}")
                    print(response.text[:300])
                    return 1
                user_id = response.json()["id"]
                print(f"created: {email} ({user_id})")
                env_updates[spec["email_env"]] = email
                env_updates[spec["password_env"]] = password
            else:
                user_id = user["id"]
                if not password:
                    # Existing test account without a known password: reset it.
                    password = secrets.token_urlsafe(18)
                    response = http.put(
                        f"/auth/v1/admin/users/{user_id}", json={"password": password}
                    )
                    if response.status_code not in {200, 201}:
                        print(f"FAIL: cannot reset password for {email}")
                        return 1
                    print(f"password reset: {email}")
                    env_updates[spec["password_env"]] = password
                else:
                    print(f"exists: {email} ({user_id})")
                env_updates.setdefault(spec["email_env"], email)

            if spec["role"] != "user":
                response = http.patch(
                    "/rest/v1/profiles",
                    params={"id": f"eq.{user_id}"},
                    json={"role": spec["role"]},
                    headers={"Prefer": "return=minimal"},
                )
                if response.status_code not in {200, 204}:
                    print(f"FAIL: cannot set role {spec['role']} for {email}")
                    return 1
                print(f"role {spec['role']}: {email}")

    _write_env(env_updates)
    print("OK: .env updated with SUPABASE_TEST_* values (passwords not printed)")
    return 0


def _list_users(http: httpx.Client) -> dict[str, dict]:
    response = http.get("/auth/v1/admin/users", params={"page": "1", "per_page": "1000"})
    if response.status_code != 200:
        print(f"FAIL: cannot list users: {response.status_code}")
        return {}
    payload = response.json()
    rows = payload.get("users", payload) if isinstance(payload, dict) else payload
    result: dict[str, dict] = {}
    for row in rows or []:
        email = str(row.get("email") or "").lower()
        if email:
            result[email] = row
    return result


def _env_value(name: str) -> str:
    env_path = BASE_DIR / ".env"
    if not env_path.exists():
        return ""
    for line in env_path.read_text(encoding="utf-8-sig").splitlines():
        if line.startswith(f"{name}="):
            return line.partition("=")[2].strip()
    return ""


def _write_env(values: dict[str, str]) -> None:
    if not values:
        return
    env_path = BASE_DIR / ".env"
    text = env_path.read_text(encoding="utf-8-sig") if env_path.exists() else ""
    lines = text.split("\n")
    seen: set[str] = set()
    for index, line in enumerate(lines):
        name = line.partition("=")[0].strip()
        if name in values and not line.strip().startswith("#"):
            lines[index] = f"{name}={values[name]}"
            seen.add(name)
    for name, value in values.items():
        if name not in seen:
            lines.append(f"{name}={value}")
    env_path.write_text("\n".join(lines), encoding="utf-8")


if __name__ == "__main__":
    raise SystemExit(main())

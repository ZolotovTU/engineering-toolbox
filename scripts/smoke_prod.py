"""Production smoke: pages, health/readiness, auth and security headers.

Usage:
    python scripts/smoke_prod.py
    python scripts/smoke_prod.py --base https://engineering-toolbox-livid.vercel.app
    python scripts/smoke_prod.py --web http://localhost:3000 --api http://127.0.0.1:8000

Exit code 1 on the first failing group; prints every check for the log.
"""

from __future__ import annotations

import argparse
import os
import time
from dataclasses import dataclass

import httpx

DEFAULT_PROD = "https://engineering-toolbox-livid.vercel.app"


@dataclass
class Check:
    name: str
    ok: bool
    detail: str = ""


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--base", default=os.environ.get("PROD_URL") or DEFAULT_PROD)
    parser.add_argument("--web", default="")
    parser.add_argument("--api", default="")
    parser.add_argument("--production", action="store_true")
    args = parser.parse_args()

    web = (args.web or args.base).rstrip("/")
    api = (args.api or args.base).rstrip("/")
    checks: list[Check] = []

    def get(url: str, expect: int = 200, **kwargs) -> httpx.Response:
        started = time.perf_counter()
        try:
            response = httpx.get(url, timeout=15.0, follow_redirects=True, **kwargs)
        except httpx.HTTPError as exc:
            response = httpx.Response(0, text=f"transport error: {exc}")
        elapsed = time.perf_counter() - started
        checks.append(
            Check(
                f"GET {url} -> {response.status_code} ({elapsed:.2f}s)",
                response.status_code == expect,
                response.text[:120],
            )
        )
        return response

    home = get(f"{web}/")
    checks.append(Check("home contains PROBE", "PROBE" in home.text))
    tools = get(f"{web}/tools")
    checks.append(Check("tools page renders", "Инструменты" in tools.text))
    feedback = get(f"{web}/feedback")
    checks.append(Check("feedback page renders", "Обратная связь" in feedback.text))
    manifest = get(f"{web}/manifest.webmanifest")
    checks.append(Check("PWA manifest", manifest.status_code == 200))

    headers = {key.lower(): value for key, value in home.headers.items()}
    checks.append(
        Check("X-Content-Type-Options", headers.get("x-content-type-options") == "nosniff")
    )
    checks.append(Check("X-Frame-Options", headers.get("x-frame-options") == "DENY"))
    checks.append(Check("Referrer-Policy", bool(headers.get("referrer-policy"))))
    checks.append(Check("Content-Security-Policy", bool(headers.get("content-security-policy"))))

    health = get(f"{api}/api/health" if api == web else f"{api}/health")
    try:
        health_json = health.json()
    except Exception:  # noqa: BLE001 - invalid JSON is a failed check
        health_json = None
    checks.append(Check("health JSON", health_json == {"status": "ok"}, health.text[:120]))
    checks.append(Check("X-Request-ID present", "x-request-id" in health.headers))

    ready = get(f"{api}/api/readyz" if api == web else f"{api}/readyz")
    try:
        ready_json = ready.json()
    except Exception:  # noqa: BLE001 - invalid JSON is a failed check
        ready_json = {}
    checks.append(
        Check(
            "readyz status ok",
            ready.status_code == 200 and ready_json.get("status") == "ok",
            ready.text[:160],
        )
    )

    me = get(f"{api}/api/me" if api == web else f"{api}/me", expect=401)
    checks.append(Check("protected route returns 401", me.status_code == 401))

    if args.production:
        docs = get(
            f"{api}/api/openapi.json" if api == web else f"{api}/openapi.json",
            expect=404,
        )
        checks.append(Check("openapi disabled in production", docs.status_code == 404))

    failed = [check for check in checks if not check.ok]
    for check in checks:
        mark = "PASS" if check.ok else "FAIL"
        print(f"{mark}  {check.name}" + (f"  [{check.detail}]" if not check.ok else ""))
    print(f"\n{len(checks) - len(failed)}/{len(checks)} checks passed")
    return 1 if failed else 0


if __name__ == "__main__":
    raise SystemExit(main())

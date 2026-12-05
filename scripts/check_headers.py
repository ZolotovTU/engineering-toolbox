"""Print security headers for the local Next.js server."""

from __future__ import annotations

import sys
import urllib.request

base = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:3000"
for path in ["/", "/tools", "/feedback"]:
    with urllib.request.urlopen(base + path, timeout=10) as response:
        headers = {key.lower(): value for key, value in response.headers.items()}
    print(f"\n{path} -> {response.status}")
    for key in (
        "content-security-policy",
        "x-content-type-options",
        "x-frame-options",
        "referrer-policy",
        "permissions-policy",
        "cross-origin-opener-policy",
    ):
        print(f"  {key}: {headers.get(key, '<missing>')}")

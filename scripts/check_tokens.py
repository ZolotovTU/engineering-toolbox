"""Report which credential environment variables exist (values are never printed)."""

from __future__ import annotations

import os

for name in ("GH_TOKEN", "GITHUB_TOKEN", "VERCEL_TOKEN", "POLZA_API_KEY"):
    print(f"{name}: {'set' if os.environ.get(name) else 'missing'}")

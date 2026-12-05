"""Run the live library e2e using backend/.env test credentials.

Values are never printed. The map is cleaned up when SUPABASE_SERVICE_KEY is
present in backend/.env.
"""

from __future__ import annotations

import os
import subprocess
import sys
from pathlib import Path

ENV_PATH = Path(__file__).resolve().parents[1] / "backend" / ".env"
values: dict[str, str] = {}
for line in ENV_PATH.read_text(encoding="utf-8-sig").splitlines():
    key, separator, value = line.partition("=")
    if separator:
        values[key.strip()] = value.strip()

os.environ["E2E_BASE_URL"] = "http://localhost:3000"
os.environ["E2E_API_URL"] = "http://127.0.0.1:8000"
os.environ["E2E_USER_EMAIL"] = values.get("SUPABASE_TEST_ANNA_EMAIL", "")
os.environ["E2E_USER_PASSWORD"] = values.get("SUPABASE_TEST_ANNA_PASSWORD", "")
os.environ["E2E_SERVICE_KEY"] = values.get("SUPABASE_SERVICE_KEY", "")
os.environ["E2E_SUPABASE_URL"] = values.get("SUPABASE_URL", "")
# A skipped live run must not look green: require the services and credentials.
os.environ["E2E_REQUIRED"] = "1"

missing = [name for name in ("E2E_USER_EMAIL", "E2E_USER_PASSWORD") if not os.environ.get(name)]
if missing:
    raise SystemExit(
        "live e2e needs SUPABASE_TEST_ANNA_EMAIL/PASSWORD in backend/.env; "
        f"missing: {', '.join(missing)}"
    )

raise SystemExit(subprocess.call([sys.executable, "-m", "pytest", "tests/e2e", "-q", "-m", "live"]))

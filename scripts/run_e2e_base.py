"""Run the offline e2e suite against a chosen web base URL."""

from __future__ import annotations

import os
import subprocess
import sys

os.environ["E2E_BASE_URL"] = sys.argv[1]
raise SystemExit(
    subprocess.call([sys.executable, "-m", "pytest", "tests/e2e", "-q", "-m", "not live"])
)

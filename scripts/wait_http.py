"""Wait until an HTTP endpoint answers, for local runs and CI."""

from __future__ import annotations

import sys
import time
import urllib.request

url = sys.argv[1]
attempts = int(sys.argv[2]) if len(sys.argv) > 2 else 60
for attempt in range(attempts):
    try:
        with urllib.request.urlopen(url, timeout=2) as response:
            if response.status < 500:
                print(f"ready after {attempt + 1}s: {response.status}")
                raise SystemExit(0)
    except SystemExit:
        raise
    except Exception:
        time.sleep(1)
print(f"not ready after {attempts}s: {url}")
raise SystemExit(1)

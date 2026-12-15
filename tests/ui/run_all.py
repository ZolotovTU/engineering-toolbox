"""Runs the local UI checks against a dev server on http://localhost:3000.

Usage:
    npm run dev            # in another terminal
    python tests/ui/run_all.py

Requires: pip install playwright && playwright install chromium
"""

import subprocess
import sys
from pathlib import Path

SCRIPTS = [
    "tools.py",
    "landing_feedback.py",
    "motion.py",
    "selects.py",
    "units.py",
    "units_all.py",
    "modbus_response.py",
    "input_rules.py",
    "opamp.py",
    "smd.py",
    "a11y.py",
]

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
(HERE / "artifacts").mkdir(exist_ok=True)

failed = []
for name in SCRIPTS:
    print(f"\n=== {name} ===")
    result = subprocess.run([sys.executable, str(HERE / name)], cwd=ROOT)
    if result.returncode != 0:
        failed.append(name)

print("\n=== summary ===")
print("failed:", ", ".join(failed) if failed else "none")
sys.exit(1 if failed else 0)

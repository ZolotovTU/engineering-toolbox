"""Run the local independent reviewer and save the output."""

from __future__ import annotations

import re
import shutil
import subprocess
from pathlib import Path

opencode = shutil.which("opencode.cmd") or shutil.which("opencode") or "opencode.cmd"
command = [
    opencode,
    "run",
    "--standalone",
    "--agent",
    "reviewer",
    "--model",
    "polza/deepseek-v4.1-flash-1017",
    "Review .review/pr.diff and .review/stat.txt as the independent reviewer. "
    "Read repository files when needed. Output concise markdown with severity, "
    "file:line, evidence and fix. End with VERDICT: APPROVE or VERDICT: REQUEST_CHANGES.",
]
result = subprocess.run(  # noqa: S603 - fixed argv list, no shell
    command,
    capture_output=True,
    text=True,
    encoding="utf-8",
    errors="replace",
    timeout=900,
)
text = re.sub(r"\x1B\[[0-9;]*[mK]", "", result.stdout + "\n" + result.stderr)
Path(".review").mkdir(exist_ok=True)
Path(".review/review-local.md").write_text(text, encoding="utf-8")
print(f"review saved: {len(text)} chars, exit {result.returncode}")
raise SystemExit(result.returncode)

"""Create .review/pr.diff and .review/stat.txt for the whole branch."""

from __future__ import annotations

import subprocess
from pathlib import Path

review = Path(".review")
review.mkdir(exist_ok=True)
diff = subprocess.check_output(
    ["git", "diff", "origin/main"], text=True, encoding="utf-8"
)
stat = subprocess.check_output(
    ["git", "diff", "--stat", "origin/main"], text=True, encoding="utf-8"
)
(review / "pr.diff").write_text(diff, encoding="utf-8")
(review / "stat.txt").write_text(stat, encoding="utf-8")
print(f"diff: {len(diff)} chars, {stat.count(chr(10))} files")

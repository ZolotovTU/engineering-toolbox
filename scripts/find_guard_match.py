"""Print added test lines that trip the tests-guard heuristic."""

from __future__ import annotations

import re
import subprocess

pattern = re.compile(
    r"(mark\.skip|mark\.xfail|\btest\.skip|\btest\.only|skipif|importorskip|assert True|--ignore|--deselect)"
)
diff = subprocess.check_output(
    ["git", "diff", "--unified=0", "origin/main...HEAD", "--", "backend/tests", "tests"],
    text=True,
    encoding="utf-8",
)
for line in diff.splitlines():
    if line.startswith("+") and not line.startswith("+++") and pattern.search(line):
        print(line)

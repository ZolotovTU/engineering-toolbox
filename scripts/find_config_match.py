"""Print added config lines that trip the tests-guard threshold check."""

from __future__ import annotations

import re
import subprocess

pattern = re.compile(
    r'^\+.*(--cov-fail-under=0|--test-coverage-lines=0|--test-coverage-branches=0|"test:unit": "(true|exit 0)"|continue-on-error: true)'
)
diff = subprocess.check_output(
    [
        "git",
        "diff",
        "--unified=0",
        "origin/main...HEAD",
        "--",
        "package.json",
        "pyproject.toml",
        "backend/pytest.ini",
    ],
    text=True,
    encoding="utf-8",
)
for line in diff.splitlines():
    if pattern.search(line):
        print(line)

"""Parse GitHub workflow YAML files to catch typos before pushing."""

from __future__ import annotations

from pathlib import Path

import yaml

paths = sorted(Path(".github/workflows").glob("*.yml")) + [
    Path(".github/dependabot.yml")
]
for path in paths:
    with path.open(encoding="utf-8") as handle:
        yaml.safe_load(handle)
    print("OK", path)

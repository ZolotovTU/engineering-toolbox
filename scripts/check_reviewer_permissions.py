"""Fail CI if a reviewer agent gets anything beyond read-only diff access.

The reviewer frontmatter is deny-first: the first rule denies every action,
then explicit `read` rules allow only pr.diff/stat.txt. This check turns that
contract into a control instead of a comment.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

import yaml

ALLOWED_READS = {"pr.diff", "**/pr.diff", "stat.txt", "**/stat.txt"}
AGENT_DIR = Path(".opencode/agents")
CONFIG = Path("opencode.json")


def check_agent(path: Path) -> list[str]:
    text = path.read_text(encoding="utf-8")
    if not text.startswith("---"):
        return [f"{path}: missing YAML frontmatter"]
    _, frontmatter, _ = text.split("---", 2)
    data = yaml.safe_load(frontmatter) or {}
    rules = data.get("permissions") or []
    if not rules:
        return [f"{path}: no permissions block"]

    problems: list[str] = []
    first = rules[0]
    if not (
        first.get("action") == "*"
        and first.get("resource") == "*"
        and first.get("effect") == "deny"
    ):
        problems.append(f"{path}: first rule must deny every action/resource")

    for rule in rules[1:]:
        if rule.get("effect") != "allow":
            continue
        if rule.get("action") != "read" or rule.get("resource") not in ALLOWED_READS:
            problems.append(f"{path}: unexpected allow rule {rule}")
    return problems


def check_config() -> list[str]:
    config = json.loads(CONFIG.read_text(encoding="utf-8"))
    servers = (config.get("mcp") or {}).get("servers") or {}
    problems: list[str] = []
    if "supabase-admin" in servers:
        problems.append(f"{CONFIG}: supabase-admin must not be in the public config")
    url = (servers.get("supabase") or {}).get("url", "")
    if "read_only=true" not in url:
        problems.append(f"{CONFIG}: supabase MCP server must be read-only")
    return problems


def main() -> int:
    agents = sorted(AGENT_DIR.glob("reviewer-*.md"))
    if not agents:
        print("no reviewer agents found", file=sys.stderr)
        return 1

    problems: list[str] = []
    for agent in agents:
        problems.extend(check_agent(agent))
    problems.extend(check_config())

    if problems:
        for problem in problems:
            print(f"ERROR {problem}", file=sys.stderr)
        return 1
    print(f"OK reviewer permissions ({len(agents)} agents) and MCP config")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

"""Fail CI if a reviewer agent gets anything beyond read-only diff access.

The reviewer frontmatter is deny-first: the first rule denies every action,
then explicit `read` rules allow only pr.diff/stat.txt. The root config must
not re-enable write tools or expose a privileged MCP server.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path
from typing import Any

import yaml

ALLOWED_READS = {"pr.diff", "**/pr.diff", "stat.txt", "**/stat.txt"}
AGENT_DIR = Path(".opencode/agents")
CONFIG = Path("opencode.json")
REQUIRED_AGENTS = {"reviewer-haiku.md", "reviewer-glm.md"}
WRITE_TOOLS = {"bash", "shell", "edit", "write", "patch"}


def _frontmatter(text: str) -> dict[str, Any] | None:
    if not text.startswith("---"):
        return None
    parts = text.split("---", 2)
    if len(parts) != 3:
        return None
    try:
        data = yaml.safe_load(parts[1])
    except yaml.YAMLError:
        return None
    return data if isinstance(data, dict) else None


def _check_rules(rules: Any, label: str) -> list[str]:
    if not isinstance(rules, list) or not rules:
        return [f"{label}: permissions must be a non-empty list"]

    problems: list[str] = []
    first = rules[0]
    if not (
        isinstance(first, dict)
        and first.get("action") == "*"
        and first.get("resource") == "*"
        and first.get("effect") == "deny"
    ):
        problems.append(f"{label}: first rule must deny every action/resource")

    for index, rule in enumerate(rules[1:], start=1):
        if not isinstance(rule, dict):
            problems.append(f"{label}: permission #{index} is not a mapping")
            continue
        effect = rule.get("effect")
        if effect != "allow":
            # Anything else (ALLOW, typo, missing) is not an explicit exception.
            problems.append(
                f"{label}: permission #{index} must have effect exactly 'allow', got {effect!r}"
            )
            continue
        if rule.get("action") != "read" or rule.get("resource") not in ALLOWED_READS:
            problems.append(f"{label}: unexpected allow rule {rule}")
    return problems


def check_agent(path: Path) -> list[str]:
    data = _frontmatter(path.read_text(encoding="utf-8"))
    if data is None:
        return [f"{path}: missing or invalid YAML frontmatter"]
    return _check_rules(data.get("permissions"), str(path))


def check_config(path: Path = CONFIG) -> list[str]:
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        return [f"{path}: cannot read JSON ({exc})"]
    if not isinstance(data, dict):
        return [f"{path}: top level must be an object"]

    problems: list[str] = []

    servers = (data.get("mcp") or {}).get("servers") or {}
    if not isinstance(servers, dict):
        problems.append(f"{path}: mcp.servers must be an object")
        servers = {}
    for name, server in servers.items():
        if "admin" in str(name).lower():
            problems.append(f"{path}: privileged MCP server {name!r} is not allowed")
        url = (server or {}).get("url", "") if isinstance(server, dict) else ""
        if name == "supabase" and "read_only=true" not in str(url):
            problems.append(f"{path}: supabase MCP server must be read-only")

    for key in ("permissions", "permission"):
        if key in data:
            problems.extend(_check_rules(data[key], f"{path}:{key}"))

    tools = data.get("tools")
    if isinstance(tools, dict):
        for name in WRITE_TOOLS:
            if tools.get(name) is True:
                problems.append(f"{path}: tool {name!r} must not be enabled")

    return problems


def main() -> int:
    agents = sorted(AGENT_DIR.glob("*.md"))
    names = {path.name for path in agents}
    problems: list[str] = []
    if not agents:
        problems.append(f"{AGENT_DIR}: no agents found")
    missing = REQUIRED_AGENTS - names
    if missing:
        problems.append(f"{AGENT_DIR}: missing reviewer agents {sorted(missing)}")

    for agent in agents:
        problems.extend(check_agent(agent))
    problems.extend(check_config(CONFIG))

    if problems:
        for problem in problems:
            print(f"ERROR {problem}", file=sys.stderr)
        return 1
    print(f"OK reviewer permissions ({len(agents)} agents) and MCP config")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

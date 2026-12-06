"""Fail CI if a reviewer agent gets anything beyond read-only diff access.

The reviewer frontmatter is deny-first: the first rule denies every action,
then explicit `read` rules allow only pr.diff/stat.txt. The public config may
expose exactly one MCP server: read-only Supabase. Anything else is rejected.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path
from typing import Any
from urllib.parse import urlparse

import yaml

ALLOWED_READS = {"pr.diff", "**/pr.diff", "stat.txt", "**/stat.txt"}
AGENT_DIR = Path(".opencode/agents")
CONFIG = Path("opencode.json")
REQUIRED_AGENTS = {"reviewer-haiku.md", "reviewer-glm.md"}
RISKY_TOOLS = {"bash", "shell", "edit", "write", "patch", "multiedit", "webfetch"}
ALLOWED_MCP = {"supabase": "mcp.supabase.com"}
TRUTHY = {"1", "true", "yes", "on", "allow", "enabled"}


def _truthy(value: Any) -> bool:
    if isinstance(value, bool):
        return value
    if isinstance(value, str):
        return value.strip().lower() in TRUTHY
    if isinstance(value, dict):
        return any(
            _truthy(item)
            for key, item in value.items()
            if key in {"enabled", "allow", "default", "value"}
        )
    return bool(value)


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


def _check_mcp(servers: Any) -> list[str]:
    if not isinstance(servers, dict):
        return ["opencode.json: mcp.servers must be an object"]

    problems: list[str] = []
    for name, server in servers.items():
        if name not in ALLOWED_MCP:
            problems.append(f"opencode.json: MCP server {name!r} is not allowed")
            continue
        if not isinstance(server, dict):
            problems.append(f"opencode.json: MCP server {name!r} must be an object")
            continue
        if server.get("type") != "remote":
            problems.append(f"opencode.json: MCP server {name!r} must be remote")
        url = str(server.get("url", ""))
        if urlparse(url).hostname != ALLOWED_MCP[name]:
            problems.append(f"opencode.json: MCP server {name!r} must point to {ALLOWED_MCP[name]}")
        if "read_only=true" not in url:
            problems.append(f"opencode.json: MCP server {name!r} must be read-only")
    return problems


def check_config(path: Path = CONFIG) -> list[str]:
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        return [f"{path}: cannot read JSON ({exc})"]
    if not isinstance(data, dict):
        return [f"{path}: top level must be an object"]

    problems: list[str] = []
    problems.extend(_check_mcp((data.get("mcp") or {}).get("servers") or {}))

    for key in ("permissions", "permission"):
        if key in data:
            problems.extend(_check_rules(data[key], f"{path}:{key}"))

    for key in ("agents", "agent", "mode"):
        if key in data:
            problems.append(f"{path}: inline agent definitions ({key}) are not allowed")

    tools = data.get("tools")
    if isinstance(tools, dict):
        for name, value in tools.items():
            if name in RISKY_TOOLS and _truthy(value):
                problems.append(f"{path}: tool {name!r} must not be enabled")

    return problems


def main() -> int:
    agents = sorted(AGENT_DIR.glob("reviewer-*.md"))
    names = {path.name for path in agents}
    problems: list[str] = []
    if not agents:
        problems.append(f"{AGENT_DIR}: no reviewer agents found")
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

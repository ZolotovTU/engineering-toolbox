"""Fail CI if a reviewer agent gets anything beyond read-only diff access.

The reviewer frontmatter is deny-first: the first rule denies every action,
then explicit `read` rules allow only pr.diff/stat.txt. The public config may
expose exactly one MCP server: read-only Supabase. Anything else is rejected.
"""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path
from typing import Any
from urllib.parse import parse_qs, urlparse

import yaml

ALLOWED_READS = {"pr.diff", "**/pr.diff", "stat.txt", "**/stat.txt"}
AGENT_DIR = Path(".opencode/agents")
CONFIG = Path("opencode.json")
REQUIRED_AGENTS = {"reviewer-haiku.md", "reviewer-glm.md"}
AGENT_KEYS = {"description", "mode", "model", "permissions"}
AGENT_MODES = {"primary", "subagent", "all"}
RISKY_TOOLS = {"bash", "shell", "edit", "write", "patch", "multiedit", "webfetch"}
ALLOWED_MCP = {"supabase": "mcp.supabase.com"}
DISABLED = {"false", "0", "no", "off", "deny", "disabled"}

FRONTMATTER = re.compile(r"\A---\s*\n(.*?)\n---\s*\n", re.DOTALL)


def _disabled(value: Any) -> bool:
    if value is False or value is None:
        return True
    if isinstance(value, str):
        return value.strip().lower() in DISABLED
    if isinstance(value, dict):
        return bool(value) and all(_disabled(item) for item in value.values())
    return False


def _frontmatter(text: str) -> dict[str, Any] | None:
    match = FRONTMATTER.match(text)
    if not match:
        return None
    block = match.group(1)
    if re.search(r"(?m)^---\s*$", block):
        return None
    keys = re.findall(r"(?m)^([A-Za-z0-9_.-]+):", block)
    if len(keys) != len(set(keys)):
        return None
    try:
        data = yaml.safe_load(block)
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

    problems: list[str] = []
    unknown = set(data) - AGENT_KEYS
    if unknown:
        problems.append(f"{path}: unexpected frontmatter keys {sorted(unknown)}")
    if data.get("mode") not in AGENT_MODES:
        problems.append(f"{path}: mode must be one of {sorted(AGENT_MODES)}")
    problems.extend(_check_rules(data.get("permissions"), str(path)))
    return problems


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
        params = parse_qs(urlparse(url).query)
        if params.get("read_only") != ["true"]:
            problems.append(f"opencode.json: MCP server {name!r} must set read_only=true")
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

    if "tools" in data:
        tools = data["tools"]
        if not isinstance(tools, dict):
            problems.append(f"{path}: tools must be an object")
        else:
            for name, value in tools.items():
                if name in RISKY_TOOLS and not _disabled(value):
                    problems.append(f"{path}: tool {name!r} must be disabled")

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

"""Tests for scripts/check_reviewer_permissions.py (CI guard)."""

from __future__ import annotations

import json
import sys
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))

from scripts.check_reviewer_permissions import check_agent, check_config  # noqa: E402


def _write_agent(tmp_path: Path, rules: object, name: str = "reviewer-glm.md") -> Path:
    path = tmp_path / name
    path.write_text(
        "---\n" + yaml.safe_dump({"permissions": rules}) + "---\nbody\n",
        encoding="utf-8",
    )
    return path


def _deny() -> dict[str, str]:
    return {"action": "*", "resource": "*", "effect": "deny"}


def _read(resource: str) -> dict[str, str]:
    return {"action": "read", "resource": resource, "effect": "allow"}


def _write_config(tmp_path: Path, data: dict) -> Path:
    path = tmp_path / "opencode.json"
    path.write_text(json.dumps(data), encoding="utf-8")
    return path


def test_valid_agent_passes(tmp_path):
    agent = _write_agent(tmp_path, [_deny(), _read("pr.diff"), _read("stat.txt")])
    assert check_agent(agent) == []


def test_misspelled_effect_fails(tmp_path):
    agent = _write_agent(
        tmp_path,
        [_deny(), {"action": "write", "resource": "*", "effect": "ALLOW"}],
    )
    assert check_agent(agent)


def test_missing_effect_fails(tmp_path):
    agent = _write_agent(tmp_path, [_deny(), {"action": "read", "resource": "pr.diff"}])
    assert check_agent(agent)


def test_write_allow_fails(tmp_path):
    agent = _write_agent(tmp_path, [_deny(), _read("secrets.env")])
    assert check_agent(agent)


def test_first_rule_must_deny(tmp_path):
    agent = _write_agent(tmp_path, [_read("pr.diff"), _deny()])
    assert check_agent(agent)


def test_missing_frontmatter_fails(tmp_path):
    path = tmp_path / "reviewer-glm.md"
    path.write_text("no frontmatter", encoding="utf-8")
    assert check_agent(path)


def test_permissions_must_be_a_list(tmp_path):
    agent = _write_agent(tmp_path, {"action": "*"})
    assert check_agent(agent)


def test_config_read_only_passes(tmp_path):
    config = _write_config(
        tmp_path,
        {"mcp": {"servers": {"supabase": {"url": "https://mcp.supabase.com/mcp?read_only=true"}}}},
    )
    assert check_config(config) == []


def test_config_rejects_admin_server(tmp_path):
    config = _write_config(
        tmp_path,
        {"mcp": {"servers": {"supabase-admin": {"url": "https://example.test"}}}},
    )
    assert check_config(config)


def test_config_requires_read_only_supabase(tmp_path):
    config = _write_config(
        tmp_path,
        {"mcp": {"servers": {"supabase": {"url": "https://mcp.supabase.com/mcp"}}}},
    )
    assert check_config(config)


def test_config_rejects_enabled_write_tools(tmp_path):
    config = _write_config(tmp_path, {"tools": {"bash": True}})
    assert check_config(config)


def test_config_rejects_root_write_permission(tmp_path):
    config = _write_config(
        tmp_path,
        {"permissions": [_deny(), {"action": "edit", "resource": "*", "effect": "allow"}]},
    )
    assert check_config(config)

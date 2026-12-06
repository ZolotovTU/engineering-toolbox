"""Tests for scripts/check_reviewer_permissions.py (CI guard)."""

from __future__ import annotations

import json
import sys
from pathlib import Path

import pytest
import yaml

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))

from scripts import check_reviewer_permissions as guard  # noqa: E402


def _write_agent(
    tmp_path: Path,
    rules: object,
    name: str = "reviewer-glm.md",
    extra: dict | None = None,
) -> Path:
    path = tmp_path / name
    data = {"mode": "primary", "permissions": rules}
    if extra:
        data.update(extra)
    path.write_text(
        "---\n" + yaml.safe_dump(data) + "---\nbody\n",
        encoding="utf-8",
    )
    return path


def _deny() -> dict[str, str]:
    return {"action": "*", "resource": "*", "effect": "deny"}


def _read(resource: str) -> dict[str, str]:
    return {"action": "read", "resource": resource, "effect": "allow"}


def _valid_config() -> dict:
    return {
        "mcp": {
            "servers": {
                "supabase": {
                    "type": "remote",
                    "url": "https://mcp.supabase.com/mcp?read_only=true",
                }
            }
        }
    }


def _write_config(tmp_path: Path, data: dict) -> Path:
    path = tmp_path / "opencode.json"
    path.write_text(json.dumps(data), encoding="utf-8")
    return path


def test_valid_agent_passes(tmp_path):
    agent = _write_agent(tmp_path, [_deny(), _read("pr.diff"), _read("stat.txt")])
    assert guard.check_agent(agent) == []


def test_misspelled_effect_fails(tmp_path):
    agent = _write_agent(
        tmp_path,
        [_deny(), {"action": "write", "resource": "*", "effect": "ALLOW"}],
    )
    assert guard.check_agent(agent)


def test_missing_effect_fails(tmp_path):
    agent = _write_agent(tmp_path, [_deny(), {"action": "read", "resource": "pr.diff"}])
    assert guard.check_agent(agent)


def test_write_action_allow_fails(tmp_path):
    agent = _write_agent(
        tmp_path, [_deny(), {"action": "write", "resource": "pr.diff", "effect": "allow"}]
    )
    assert guard.check_agent(agent)


def test_glob_read_allow_fails(tmp_path):
    agent = _write_agent(tmp_path, [_deny(), _read("**/*")])
    assert guard.check_agent(agent)


def test_first_rule_must_deny(tmp_path):
    agent = _write_agent(tmp_path, [_read("pr.diff"), _deny()])
    assert guard.check_agent(agent)


def test_missing_frontmatter_fails(tmp_path):
    path = tmp_path / "reviewer-glm.md"
    path.write_text("no frontmatter", encoding="utf-8")
    assert guard.check_agent(path)


def test_unclosed_frontmatter_fails(tmp_path):
    path = tmp_path / "reviewer-glm.md"
    path.write_text("---\npermissions: []\n", encoding="utf-8")
    assert guard.check_agent(path)


def test_empty_permissions_fails(tmp_path):
    agent = _write_agent(tmp_path, [])
    assert guard.check_agent(agent)


def test_permissions_must_be_a_list(tmp_path):
    agent = _write_agent(tmp_path, {"action": "*"})
    assert guard.check_agent(agent)


def test_invalid_yaml_fails(tmp_path):
    path = tmp_path / "reviewer-glm.md"
    path.write_text("---\npermissions: [\n---\nbody\n", encoding="utf-8")
    assert guard.check_agent(path)


def test_agent_tools_key_is_rejected(tmp_path):
    agent = _write_agent(tmp_path, [_deny(), _read("pr.diff")], extra={"tools": {"bash": True}})
    assert guard.check_agent(agent)


def test_agent_permission_key_is_rejected(tmp_path):
    agent = _write_agent(
        tmp_path, [_deny(), _read("pr.diff")], extra={"permission": {"bash": "allow"}}
    )
    assert guard.check_agent(agent)


def test_agent_mode_is_required(tmp_path):
    path = tmp_path / "reviewer-glm.md"
    path.write_text(
        "---\n" + yaml.safe_dump({"permissions": [_deny(), _read("pr.diff")]}) + "---\n",
        encoding="utf-8",
    )
    assert guard.check_agent(path)


def test_duplicate_frontmatter_key_fails(tmp_path):
    path = tmp_path / "reviewer-glm.md"
    path.write_text(
        "---\nmode: primary\npermissions: []\npermissions: []\n---\n",
        encoding="utf-8",
    )
    assert guard.check_agent(path)


def test_quoted_duplicate_frontmatter_key_fails(tmp_path):
    path = tmp_path / "reviewer-glm.md"
    path.write_text(
        '---\nmode: primary\npermissions: []\n"permissions": []\n---\n',
        encoding="utf-8",
    )
    assert guard.check_agent(path)


@pytest.mark.parametrize("mode", ["bogus", ["primary"], None, 1])
def test_agent_mode_values_are_validated(tmp_path, mode):
    agent = _write_agent(tmp_path, [_deny(), _read("pr.diff")], extra={"mode": mode})
    assert guard.check_agent(agent)


def test_config_read_only_passes(tmp_path):
    assert guard.check_config(_write_config(tmp_path, _valid_config())) == []


def test_config_rejects_admin_server(tmp_path):
    config = _valid_config()
    config["mcp"]["servers"]["supabase-admin"] = {
        "type": "remote",
        "url": "https://example.test",
    }
    assert guard.check_config(_write_config(tmp_path, config))


def test_config_rejects_extra_server(tmp_path):
    config = _valid_config()
    config["mcp"]["servers"]["db"] = {"command": ["npx", "some-write-mcp"]}
    assert guard.check_config(_write_config(tmp_path, config))


def test_config_requires_remote_supabase(tmp_path):
    config = _valid_config()
    del config["mcp"]["servers"]["supabase"]["type"]
    assert guard.check_config(_write_config(tmp_path, config))


def test_config_requires_read_only_supabase(tmp_path):
    for url in (
        "https://mcp.supabase.com/mcp",
        "https://mcp.supabase.com/mcp?read_only=false",
        "https://mcp.supabase.com/mcp?read_only=false&note=read_only=true",
        "https://mcp.supabase.com/mcp?xread_only=true",
    ):
        config = _valid_config()
        config["mcp"]["servers"]["supabase"]["url"] = url
        assert guard.check_config(_write_config(tmp_path, config)), url


def test_config_read_only_false_string_is_rejected(tmp_path):
    config = _valid_config()
    config["mcp"]["servers"]["supabase"]["url"] = "https://mcp.supabase.com/mcp?read_only=false"
    assert guard.check_config(_write_config(tmp_path, config))


def test_config_requires_https_mcp(tmp_path):
    config = _valid_config()
    config["mcp"]["servers"]["supabase"]["url"] = "http://mcp.supabase.com/mcp?read_only=true"
    assert guard.check_config(_write_config(tmp_path, config))


def test_config_read_only_is_case_sensitive(tmp_path):
    config = _valid_config()
    config["mcp"]["servers"]["supabase"]["url"] = "https://mcp.supabase.com/mcp?read_only=TRUE"
    assert guard.check_config(_write_config(tmp_path, config))


def test_config_rejects_foreign_host(tmp_path):
    config = _valid_config()
    config["mcp"]["servers"]["supabase"]["url"] = "https://evil.test/mcp?read_only=true"
    assert guard.check_config(_write_config(tmp_path, config))


def test_config_rejects_enabled_write_tools(tmp_path):
    enabled_values = (
        True,
        "allow",
        "true",
        "false",
        "0",
        "off",
        None,
        0,
        [],
        {},
        {"enabled": True},
        {"allowed": True},
        {"enabled": False, "allow": True},
    )
    for value in enabled_values:
        assert guard.check_config(_write_config(tmp_path, {"tools": {"bash": value}})), value
    for value in (False, {"enabled": False}):
        assert guard.check_config(_write_config(tmp_path, {"tools": {"bash": value}})) == []


def test_config_tool_names_are_case_insensitive(tmp_path):
    for name in ("Bash", "BASH", " bash ", "WebFetch", "*"):
        assert guard.check_config(_write_config(tmp_path, {"tools": {name: True}})), name


def test_config_rejects_non_object_tools(tmp_path):
    for tools in (["bash"], "bash", 1):
        assert guard.check_config(_write_config(tmp_path, {"tools": tools}))


def test_config_rejects_root_write_permission(tmp_path):
    config = {
        "permissions": [
            _deny(),
            {"action": "edit", "resource": "*", "effect": "allow"},
        ]
    }
    assert guard.check_config(_write_config(tmp_path, config))


def test_config_rejects_inline_agents(tmp_path):
    assert guard.check_config(_write_config(tmp_path, {"agents": {"x": {}}}))


def test_config_rejects_broken_json(tmp_path):
    path = tmp_path / "opencode.json"
    path.write_text("{not json", encoding="utf-8")
    assert guard.check_config(path)


def test_config_rejects_non_object(tmp_path):
    path = tmp_path / "opencode.json"
    path.write_text("[]", encoding="utf-8")
    assert guard.check_config(path)


def test_main_requires_both_reviewers(tmp_path, monkeypatch):
    agent_dir = tmp_path / "agents"
    agent_dir.mkdir()
    _write_agent(agent_dir, [_deny(), _read("pr.diff")], name="reviewer-haiku.md")
    config = _write_config(tmp_path, _valid_config())
    monkeypatch.setattr(guard, "AGENT_DIR", agent_dir)
    monkeypatch.setattr(guard, "CONFIG", config)
    assert guard.main() == 1


def test_main_fails_when_agent_dir_is_missing(tmp_path, monkeypatch):
    monkeypatch.setattr(guard, "AGENT_DIR", tmp_path / "missing")
    monkeypatch.setattr(guard, "CONFIG", _write_config(tmp_path, _valid_config()))
    assert guard.main() == 1


def test_main_fails_when_config_is_missing(tmp_path, monkeypatch):
    agent_dir = tmp_path / "agents"
    agent_dir.mkdir()
    for name in ("reviewer-haiku.md", "reviewer-glm.md"):
        _write_agent(agent_dir, [_deny(), _read("pr.diff")], name=name)
    monkeypatch.setattr(guard, "AGENT_DIR", agent_dir)
    monkeypatch.setattr(guard, "CONFIG", tmp_path / "missing.json")
    assert guard.main() == 1


def test_main_fails_on_invalid_agent(tmp_path, monkeypatch):
    agent_dir = tmp_path / "agents"
    agent_dir.mkdir()
    for name in ("reviewer-haiku.md", "reviewer-glm.md"):
        _write_agent(
            agent_dir,
            [_deny(), {"action": "write", "resource": "*", "effect": "allow"}],
            name=name,
        )
    config = _write_config(tmp_path, _valid_config())
    monkeypatch.setattr(guard, "AGENT_DIR", agent_dir)
    monkeypatch.setattr(guard, "CONFIG", config)
    assert guard.main() == 1


def test_main_rejects_extra_agent_files(tmp_path, monkeypatch):
    agent_dir = tmp_path / "agents"
    agent_dir.mkdir()
    for name in ("reviewer-haiku.md", "reviewer-glm.md"):
        _write_agent(agent_dir, [_deny(), _read("pr.diff")], name=name)
    _write_agent(agent_dir, [_deny(), _read("pr.diff")], name="reviewer-evil.md")
    config = _write_config(tmp_path, _valid_config())
    monkeypatch.setattr(guard, "AGENT_DIR", agent_dir)
    monkeypatch.setattr(guard, "CONFIG", config)
    assert guard.main() == 1


def test_main_passes_with_valid_layout(tmp_path, monkeypatch):
    agent_dir = tmp_path / "agents"
    agent_dir.mkdir()
    for name in ("reviewer-haiku.md", "reviewer-glm.md"):
        _write_agent(agent_dir, [_deny(), _read("pr.diff")], name=name)
    config = _write_config(tmp_path, _valid_config())
    monkeypatch.setattr(guard, "AGENT_DIR", agent_dir)
    monkeypatch.setattr(guard, "CONFIG", config)
    assert guard.main() == 0

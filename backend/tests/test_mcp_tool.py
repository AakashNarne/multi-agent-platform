from __future__ import annotations

import pytest

from app.core.config import settings
from app.tools.mcp_client import McpTool


async def test_mcp_no_servers_configured(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(settings, "mcp_servers", "{}")
    result = await McpTool().call(server="anything", action="list")
    assert not result.ok
    assert "no MCP servers" in (result.error or "")


async def test_mcp_unknown_server(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(settings, "mcp_servers", '{"known": "http://127.0.0.1:1/mcp"}')
    result = await McpTool().call(server="other", action="list")
    assert not result.ok
    assert "unknown MCP server" in (result.error or "")


async def test_mcp_bad_action(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(settings, "mcp_servers", '{"known": "http://127.0.0.1:1/mcp"}')
    result = await McpTool().call(server="known", action="explode")
    assert not result.ok
    assert "action" in (result.error or "")

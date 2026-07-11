from __future__ import annotations

import contextlib
import json
from typing import Any, ClassVar

import httpx

from app.core.config import settings
from app.core.logging import get_logger
from app.tools.base import ToolBase, ToolResult

log = get_logger(__name__)

_PROTOCOL_VERSION = "2025-06-18"
_CLIENT_INFO = {"name": "multi-agent-platform", "version": "0.9"}
_MAX_OUTPUT = 100_000  # cap rendered text so a chatty server can't blow up a run


class McpTool(ToolBase):
    """Call a tool on a configured external MCP server over the Streamable-HTTP
    transport. Servers are declared in `MCP_SERVERS` (see config). This is the
    Phase 17 connector path: it lets an agent reach any MCP-compatible tool
    without us writing a bespoke adapter per service.

    The tool performs a fresh stateless handshake per call (initialize ->
    initialized -> the requested method). MCP servers are untrusted: nothing is
    executed locally, output is size-capped, and only servers in the allow-list
    map are reachable.
    """

    name: ClassVar[str] = "mcp_call"
    description: ClassVar[str] = (
        "Call a tool on an external MCP (Model Context Protocol) server "
        "configured by the operator. Use action='list' to discover a server's "
        "tools, or action='call' with a tool name and arguments to invoke one."
    )
    parameters: ClassVar[dict[str, Any]] = {
        "type": "object",
        "properties": {
            "server": {
                "type": "string",
                "description": "Configured MCP server name (from MCP_SERVERS).",
            },
            "action": {
                "type": "string",
                "enum": ["list", "call"],
                "description": "'list' to list the server's tools, 'call' to invoke one.",
            },
            "tool": {
                "type": "string",
                "description": "Remote tool name (required when action='call').",
            },
            "arguments": {
                "type": "object",
                "description": "Arguments object for the remote tool.",
                "additionalProperties": True,
            },
        },
        "required": ["server", "action"],
    }

    async def call(self, *, agent_id: str | None = None, **kwargs: Any) -> ToolResult:
        servers = settings.mcp_server_map
        if not servers:
            return ToolResult(
                ok=False,
                output="",
                error="no MCP servers configured. Set MCP_SERVERS in the environment.",
            )

        server = str(kwargs.get("server", "")).strip()
        if server not in servers:
            return ToolResult(
                ok=False,
                output="",
                error=f"unknown MCP server '{server}'. Configured: {', '.join(sorted(servers))}",
            )
        url = servers[server]

        action = str(kwargs.get("action", "")).strip()
        if action not in ("list", "call"):
            return ToolResult(ok=False, output="", error="action must be 'list' or 'call'")

        try:
            async with httpx.AsyncClient(timeout=settings.mcp_timeout_seconds) as client:
                session_id = await _initialize(client, url)
                if action == "list":
                    result = await _rpc(client, url, session_id, "tools/list", {}, 2)
                    return _render_tool_list(server, result)

                tool = str(kwargs.get("tool", "")).strip()
                if not tool:
                    return ToolResult(ok=False, output="", error="tool is required for action='call'")
                arguments = kwargs.get("arguments") or {}
                if not isinstance(arguments, dict):
                    return ToolResult(ok=False, output="", error="arguments must be an object")
                result = await _rpc(
                    client,
                    url,
                    session_id,
                    "tools/call",
                    {"name": tool, "arguments": arguments},
                    3,
                )
                return _render_call_result(server, tool, result)
        except _McpError as exc:
            return ToolResult(ok=False, output="", error=f"mcp error: {exc}")
        except httpx.HTTPError as exc:
            return ToolResult(ok=False, output="", error=f"mcp transport error: {exc}")


class _McpError(Exception):
    """A JSON-RPC error or protocol violation from an MCP server."""


async def _initialize(client: httpx.AsyncClient, url: str) -> str | None:
    """Run the MCP initialize handshake. Returns the session id (if the server
    issued one via the Mcp-Session-Id header) to thread through later calls."""
    headers = {
        "Content-Type": "application/json",
        "Accept": "application/json, text/event-stream",
    }
    body = {
        "jsonrpc": "2.0",
        "id": 1,
        "method": "initialize",
        "params": {
            "protocolVersion": _PROTOCOL_VERSION,
            "capabilities": {},
            "clientInfo": _CLIENT_INFO,
        },
    }
    resp = await client.post(url, json=body, headers=headers)
    resp.raise_for_status()
    session_id: str | None = resp.headers.get("mcp-session-id")
    _result_from_response(resp)  # validate the initialize result / surface errors

    # Notify the server we're initialized (fire-and-forget; ignore the ack).
    notify_headers = dict(headers)
    if session_id:
        notify_headers["Mcp-Session-Id"] = session_id
    with contextlib.suppress(httpx.HTTPError):
        await client.post(
            url,
            json={"jsonrpc": "2.0", "method": "notifications/initialized"},
            headers=notify_headers,
        )
    return session_id


async def _rpc(
    client: httpx.AsyncClient,
    url: str,
    session_id: str | None,
    method: str,
    params: dict[str, Any],
    req_id: int,
) -> dict[str, Any]:
    headers = {
        "Content-Type": "application/json",
        "Accept": "application/json, text/event-stream",
    }
    if session_id:
        headers["Mcp-Session-Id"] = session_id
    body = {"jsonrpc": "2.0", "id": req_id, "method": method, "params": params}
    resp = await client.post(url, json=body, headers=headers)
    resp.raise_for_status()
    return _result_from_response(resp)


def _result_from_response(resp: httpx.Response) -> dict[str, Any]:
    """Parse a JSON-RPC response that may arrive as application/json or as an
    SSE stream (text/event-stream). Raises _McpError on a JSON-RPC error."""
    content_type = resp.headers.get("content-type", "")
    if "text/event-stream" in content_type:
        message = _parse_sse(resp.text)
    else:
        try:
            message = resp.json()
        except json.JSONDecodeError as exc:
            raise _McpError(f"non-JSON response: {exc}") from exc

    if not isinstance(message, dict):
        raise _McpError("unexpected response shape")
    err = message.get("error")
    if err:
        msg = err.get("message", "unknown") if isinstance(err, dict) else str(err)
        raise _McpError(msg)
    result = message.get("result")
    return result if isinstance(result, dict) else {}


def _parse_sse(text: str) -> Any:
    """Pull the first JSON-RPC message out of an SSE body (the last `data:`
    block that parses as JSON)."""
    last: Any = None
    for block in text.split("\n\n"):
        data_lines = [
            line[len("data:") :].strip()
            for line in block.splitlines()
            if line.startswith("data:")
        ]
        if not data_lines:
            continue
        try:
            last = json.loads("".join(data_lines))
        except json.JSONDecodeError:
            continue
    if last is None:
        raise _McpError("no JSON data in SSE stream")
    return last


def _render_tool_list(server: str, result: dict[str, Any]) -> ToolResult:
    tools = result.get("tools", [])
    names = [t.get("name", "?") for t in tools if isinstance(t, dict)]
    lines = []
    for t in tools:
        if not isinstance(t, dict):
            continue
        lines.append(f"- {t.get('name', '?')}: {t.get('description', '')}".rstrip())
    output = "\n".join(lines)[:_MAX_OUTPUT] or "(server exposes no tools)"
    return ToolResult(
        ok=True,
        output=output,
        metadata={"server": server, "tool_count": len(names), "tools": names},
    )


def _render_call_result(server: str, tool: str, result: dict[str, Any]) -> ToolResult:
    is_error = bool(result.get("isError"))
    parts: list[str] = []
    for item in result.get("content", []):
        if not isinstance(item, dict):
            continue
        if item.get("type") == "text":
            parts.append(str(item.get("text", "")))
        else:
            parts.append(f"[{item.get('type', 'content')}]")
    output = "\n".join(parts)[:_MAX_OUTPUT]
    return ToolResult(
        ok=not is_error,
        output=output,
        metadata={"server": server, "tool": tool},
        error=None if not is_error else "remote tool reported an error",
    )

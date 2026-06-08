from __future__ import annotations

from app.tools.base import ToolBase, ToolResult
from app.tools.file_read import FileReadTool
from app.tools.file_write import FileWriteTool
from app.tools.http_fetch import HttpFetchTool
from app.tools.mcp_client import McpTool
from app.tools.python_exec import PythonExecTool
from app.tools.sql_query import SqlQueryTool
from app.tools.web_search import WebSearchTool

_REGISTRY: dict[str, ToolBase] = {}


def register(tool: ToolBase) -> None:
    _REGISTRY[tool.name] = tool


def get_tool(name: str) -> ToolBase | None:
    return _REGISTRY.get(name)


def list_tools() -> list[ToolBase]:
    return list(_REGISTRY.values())


# Register built-ins on import.
for _tool in (
    WebSearchTool(),
    HttpFetchTool(),
    FileReadTool(),
    FileWriteTool(),
    PythonExecTool(),
    SqlQueryTool(),
    McpTool(),
):
    register(_tool)


__all__ = [
    "FileReadTool",
    "FileWriteTool",
    "HttpFetchTool",
    "McpTool",
    "PythonExecTool",
    "SqlQueryTool",
    "ToolBase",
    "ToolResult",
    "WebSearchTool",
    "get_tool",
    "list_tools",
    "register",
]

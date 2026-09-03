from __future__ import annotations

import sys
from pathlib import Path

import pytest

from app.tools import get_tool, list_tools
from app.tools.file_read import FileReadTool
from app.tools.file_write import FileWriteTool
from app.tools.http_fetch import HttpFetchTool
from app.tools.python_exec import PythonExecTool
from app.tools.sql_query import _check_readonly


def test_registry_has_builtins() -> None:
    names = {t.name for t in list_tools()}
    assert names == {
        "web_search",
        "http_fetch",
        "file_read",
        "file_write",
        "python_exec",
        "sql_query",
        "mcp_call",
    }


def test_get_tool_returns_instance_or_none() -> None:
    assert isinstance(get_tool("file_read"), FileReadTool)
    assert get_tool("nope") is None


async def test_file_write_then_read_roundtrip(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("WORKSPACE_DIR", str(tmp_path))
    from app.core.config import get_settings

    get_settings.cache_clear()

    writer = FileWriteTool()
    reader = FileReadTool()

    write_result = await writer.call(
        agent_id="00000000-0000-0000-0000-000000000001",
        path="notes/hello.txt",
        content="hello world",
    )
    assert write_result.ok, write_result.error

    read_result = await reader.call(
        agent_id="00000000-0000-0000-0000-000000000001",
        path="notes/hello.txt",
    )
    assert read_result.ok
    assert read_result.output == "hello world"


async def test_file_read_rejects_escape(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("WORKSPACE_DIR", str(tmp_path))
    from app.core.config import get_settings

    get_settings.cache_clear()

    reader = FileReadTool()
    result = await reader.call(agent_id="agent1", path="../../etc/passwd")
    assert not result.ok
    assert "escape" in (result.error or "")


async def test_http_fetch_rejects_non_http() -> None:
    fetcher = HttpFetchTool()
    result = await fetcher.call(url="file:///etc/passwd")
    assert not result.ok
    assert "http" in (result.error or "")


@pytest.mark.skipif(sys.platform == "win32", reason="resource module is Unix-only")
async def test_python_exec_captures_stdout() -> None:
    exec_tool = PythonExecTool()
    result = await exec_tool.call(code="print(2 + 2)")
    assert result.ok
    assert result.output.strip() == "4"


@pytest.mark.skipif(sys.platform == "win32", reason="resource module is Unix-only")
async def test_python_exec_timeout() -> None:
    exec_tool = PythonExecTool()
    result = await exec_tool.call(code="import time; time.sleep(5)", timeout_seconds=1)
    assert not result.ok
    assert "timeout" in (result.error or "")


# --- sql_query read-only guard --------------------------------------------


@pytest.mark.parametrize(
    "query",
    [
        # Every column TimestampMixin emits used to trip a substring scan for
        # CREATE / UPDATE / DELETE.
        "SELECT created_at FROM t",
        "SELECT updated_at, deleted_at FROM t",
        # ...as did a write keyword sitting inside quoted data.
        "SELECT * FROM t WHERE note = 'please delete'",
        "WITH x AS (SELECT 1) SELECT * FROM x",
    ],
)
def test_check_readonly_allows_selects(query: str) -> None:
    assert _check_readonly(query) is None


@pytest.mark.parametrize(
    "query",
    [
        "DELETE FROM t",
        "DROP TABLE t",
        "INSERT INTO t VALUES (1)",
        "UPDATE t SET a = 1",
        "PRAGMA table_info(t)",
        "ATTACH DATABASE 'x' AS y",
        "SELECT 1; DROP TABLE t",
    ],
)
def test_check_readonly_rejects_writes(query: str) -> None:
    assert _check_readonly(query) is not None

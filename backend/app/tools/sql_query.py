from __future__ import annotations

import asyncio
import json
import sqlite3
from pathlib import Path
from typing import Any, ClassVar

import sqlglot
from sqlglot import expressions as exp

from app.core.config import settings
from app.tools.base import ToolBase, ToolResult

MAX_ROWS = 500


class SqlQueryTool(ToolBase):
    name: ClassVar[str] = "sql_query"
    description: ClassVar[str] = (
        "Run a read-only SQL query against the agent's per-agent SQLite sandbox. "
        "Only SELECT / WITH ... SELECT statements are allowed."
    )
    parameters: ClassVar[dict[str, Any]] = {
        "type": "object",
        "properties": {
            "query": {"type": "string", "description": "A SELECT statement."},
            "limit": {
                "type": "integer",
                "description": "Maximum rows to return (1-500).",
                "minimum": 1,
                "maximum": MAX_ROWS,
                "default": 100,
            },
        },
        "required": ["query"],
    }

    async def call(self, *, agent_id: str | None = None, **kwargs: Any) -> ToolResult:
        if not agent_id:
            return ToolResult(ok=False, output="", error="agent_id is required")
        query = kwargs.get("query", "").strip()
        if not query:
            return ToolResult(ok=False, output="", error="query is required")
        limit = int(kwargs.get("limit", 100))
        limit = max(1, min(MAX_ROWS, limit))

        if not _is_readonly(query):
            return ToolResult(
                ok=False,
                output="",
                error="only SELECT / WITH...SELECT is allowed",
            )

        db_path = _agent_db_path(agent_id)

        def _exec() -> tuple[list[str], list[tuple[Any, ...]]]:
            uri = f"file:{db_path}?mode=ro"
            with sqlite3.connect(uri, uri=True, timeout=5) as conn:
                conn.row_factory = sqlite3.Row
                cur = conn.execute(query)
                rows = cur.fetchmany(limit)
                cols = [d[0] for d in cur.description] if cur.description else []
                return cols, [tuple(r) for r in rows]

        try:
            cols, rows = await asyncio.to_thread(_exec)
        except sqlite3.Error as exc:
            return ToolResult(ok=False, output="", error=f"sqlite error: {exc}")

        payload = {"columns": cols, "rows": [list(r) for r in rows], "row_count": len(rows)}
        return ToolResult(
            ok=True,
            output=json.dumps(payload, default=str),
            metadata={"row_count": len(rows)},
        )


def _is_readonly(query: str) -> bool:
    try:
        parsed = sqlglot.parse(query, read="sqlite")
    except sqlglot.errors.ParseError:
        return False
    if not parsed:
        return False
    for stmt in parsed:
        if stmt is None:
            return False
        if not isinstance(stmt, exp.Select | exp.Union | exp.With):
            return False
    return True


def _agent_db_path(agent_id: str) -> Path:
    root = settings.workspace_path / f"agent_{agent_id}"
    root.mkdir(parents=True, exist_ok=True)
    db = root / "sandbox.db"
    if not db.exists():
        sqlite3.connect(db).close()
    return db

from __future__ import annotations

import asyncio
import json
import re
import sqlite3
from pathlib import Path
from typing import Any, ClassVar

import sqlglot
from sqlglot import expressions as exp

from app.core.config import settings
from app.tools.base import ToolBase, ToolResult

MAX_ROWS = 500

# Upper-cased keywords that must never appear in a query we run — belt-and-
# suspenders check on top of the sqlglot AST walk.
_WRITE_KEYWORDS: frozenset[str] = frozenset({
    "INSERT", "UPDATE", "DELETE", "DROP", "TRUNCATE",
    "ALTER", "GRANT", "REVOKE", "CREATE", "REPLACE",
    "ATTACH", "DETACH", "PRAGMA",
})

# Quoted string literals are stripped before the keyword scan, and the scan
# matches whole words only. A plain substring scan rejected every query
# touching `created_at` / `updated_at` / `deleted_at` — i.e. every column this
# project's own TimestampMixin emits — and any row whose text happened to
# contain "delete".
_STRING_LITERAL_RE = re.compile(r"'(?:''|[^'])*'")
_WRITE_KEYWORD_RE = re.compile(r"\b(" + "|".join(sorted(_WRITE_KEYWORDS)) + r")\b")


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

        reject_reason = _check_readonly(query)
        if reject_reason:
            return ToolResult(ok=False, output="", error=reject_reason)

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


def _check_readonly(query: str) -> str | None:
    """Return an error string if *query* is not purely read-only, else None."""
    scanned = _STRING_LITERAL_RE.sub("''", query.upper())
    found = _WRITE_KEYWORD_RE.search(scanned)
    if found:
        return f"only SELECT / WITH...SELECT is allowed; found: {found.group(1)}"

    try:
        parsed = sqlglot.parse(query, read="sqlite")
    except sqlglot.errors.ParseError:
        return "query could not be parsed"
    if not parsed:
        return "empty query"
    for stmt in parsed:
        if stmt is None:
            return "empty statement"
        if not isinstance(stmt, exp.Select | exp.Union | exp.With):
            return f"only SELECT / WITH...SELECT is allowed; got: {type(stmt).__name__}"
    return None


def _agent_db_path(agent_id: str) -> Path:
    root = settings.workspace_path / f"agent_{agent_id}"
    root.mkdir(parents=True, exist_ok=True)
    db = root / "sandbox.db"
    if not db.exists():
        sqlite3.connect(db).close()
    return db

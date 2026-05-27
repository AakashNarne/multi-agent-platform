from __future__ import annotations

import asyncio
from typing import Any, ClassVar

from app.tools.base import ToolBase, ToolResult


class WebSearchTool(ToolBase):
    name: ClassVar[str] = "web_search"
    description: ClassVar[str] = (
        "Search the public web via DuckDuckGo. Returns the top N results "
        "(title, url, snippet). No API key required."
    )
    parameters: ClassVar[dict[str, Any]] = {
        "type": "object",
        "properties": {
            "query": {"type": "string", "description": "The search query."},
            "max_results": {
                "type": "integer",
                "description": "Number of results to return (1-10).",
                "minimum": 1,
                "maximum": 10,
                "default": 5,
            },
        },
        "required": ["query"],
    }

    async def call(self, *, agent_id: str | None = None, **kwargs: Any) -> ToolResult:
        query = kwargs.get("query", "").strip()
        if not query:
            return ToolResult(ok=False, output="", error="query is required")
        max_results = int(kwargs.get("max_results", 5))
        max_results = max(1, min(10, max_results))

        try:
            results = await asyncio.to_thread(_ddg_search, query, max_results)
        except Exception as exc:
            return ToolResult(ok=False, output="", error=f"search failed: {exc}")

        if not results:
            return ToolResult(ok=True, output="(no results)", metadata={"count": 0})

        rendered = "\n\n".join(
            f"{idx + 1}. {r['title']}\n   {r['href']}\n   {r['body']}"
            for idx, r in enumerate(results)
        )
        return ToolResult(
            ok=True,
            output=rendered,
            metadata={"count": len(results), "query": query},
        )


def _ddg_search(query: str, max_results: int) -> list[dict[str, str]]:
    from ddgs import DDGS

    out: list[dict[str, str]] = []
    with DDGS() as ddgs:
        for item in ddgs.text(query, max_results=max_results):
            out.append(
                {
                    "title": str(item.get("title", "")),
                    "href": str(item.get("href", "")),
                    "body": str(item.get("body", "")),
                }
            )
    return out

from __future__ import annotations

from typing import Any, ClassVar

import httpx

from app.tools.base import ToolBase, ToolResult

MAX_BYTES = 1_000_000  # 1 MB cap on fetched body
TIMEOUT_SECONDS = 15


class HttpFetchTool(ToolBase):
    name: ClassVar[str] = "http_fetch"
    description: ClassVar[str] = (
        "Fetch a URL via HTTP GET and return the response body as text. "
        "Only http:// and https:// are allowed. Body capped at 1 MB."
    )
    parameters: ClassVar[dict[str, Any]] = {
        "type": "object",
        "properties": {
            "url": {"type": "string", "description": "Absolute http(s) URL."},
            "headers": {
                "type": "object",
                "description": "Optional request headers.",
                "additionalProperties": {"type": "string"},
            },
        },
        "required": ["url"],
    }

    async def call(self, *, agent_id: str | None = None, **kwargs: Any) -> ToolResult:
        url = kwargs.get("url", "").strip()
        if not url:
            return ToolResult(ok=False, output="", error="url is required")
        if not (url.startswith("http://") or url.startswith("https://")):
            return ToolResult(ok=False, output="", error="only http(s) URLs are allowed")

        headers_raw = kwargs.get("headers") or {}
        headers: dict[str, str] = {str(k): str(v) for k, v in headers_raw.items()}
        headers.setdefault("User-Agent", "multi-agent-platform/0.3")

        try:
            async with httpx.AsyncClient(
                follow_redirects=True,
                timeout=TIMEOUT_SECONDS,
            ) as client:
                resp = await client.get(url, headers=headers)
        except httpx.HTTPError as exc:
            return ToolResult(ok=False, output="", error=f"http error: {exc}")

        body = resp.content[:MAX_BYTES]
        try:
            text = body.decode(resp.encoding or "utf-8", errors="replace")
        except LookupError:
            text = body.decode("utf-8", errors="replace")

        truncated = len(resp.content) > MAX_BYTES
        return ToolResult(
            ok=resp.is_success,
            output=text,
            metadata={
                "status_code": resp.status_code,
                "content_type": resp.headers.get("content-type", ""),
                "bytes": min(len(resp.content), MAX_BYTES),
                "truncated": truncated,
                "final_url": str(resp.url),
            },
            error=None if resp.is_success else f"non-2xx status: {resp.status_code}",
        )

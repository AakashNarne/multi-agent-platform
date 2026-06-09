from __future__ import annotations

import re
from typing import Any, ClassVar

import httpx

from app.core.config import settings
from app.core.logging import get_logger
from app.tools.base import ToolBase, ToolResult

log = get_logger(__name__)

MAX_BYTES = 1_000_000  # 1 MB cap on the raw fetched body (transport safety net)
TIMEOUT_SECONDS = 15


class HttpFetchTool(ToolBase):
    name: ClassVar[str] = "http_fetch"
    description: ClassVar[str] = (
        "Fetch a URL via HTTP GET and return the response body as text. "
        "Only http:// and https:// are allowed. HTML is stripped to readable "
        "text and the result is capped for LLM context."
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

        byte_truncated = len(resp.content) > MAX_BYTES
        content_type = resp.headers.get("content-type", "")

        stripped_html = False
        if "text/html" in content_type.lower() and settings.http_fetch_strip_html:
            stripped = _strip_html(text)
            if stripped is not None:
                text = stripped
                stripped_html = True

        chars_original = len(text)
        max_chars = settings.http_fetch_max_chars
        if chars_original > max_chars:
            text = text[:max_chars] + f"\n\n[...truncated, original was {chars_original} chars]"
            log.info(
                "http_fetch_truncated",
                url=url,
                original_chars=chars_original,
                returned_chars=len(text),
            )
        chars_returned = len(text)

        return ToolResult(
            ok=resp.is_success,
            output=text,
            metadata={
                "status_code": resp.status_code,
                "content_type": content_type,
                "bytes": min(len(resp.content), MAX_BYTES),
                "truncated": byte_truncated,
                "final_url": str(resp.url),
                "chars_returned": chars_returned,
                "chars_original": chars_original,
                "stripped_html": stripped_html,
            },
            error=None if resp.is_success else f"non-2xx status: {resp.status_code}",
        )


def _strip_html(html: str) -> str | None:
    try:
        from bs4 import BeautifulSoup
    except ImportError:
        return None
    soup = BeautifulSoup(html, "html.parser")
    text = soup.get_text(separator=" ", strip=True)
    return re.sub(r"\s+", " ", text).strip()

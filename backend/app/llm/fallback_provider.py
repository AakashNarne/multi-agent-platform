from __future__ import annotations

import asyncio
from typing import Any

import httpx

from app.core.logging import get_logger
from app.llm.base import LLMMessage, LLMProvider, LLMResponse

log = get_logger(__name__)


class FallbackProvider:
    """Routes to a primary provider and, on transient failures only, retries
    once on a secondary. Transient = HTTP 429, HTTP 5xx, request timeout, or a
    connection error. Any other failure (4xx client errors, bad prompts,
    unknown models) propagates without falling back.
    """

    name: str = "fallback"

    def __init__(self, *, primary: LLMProvider, fallback: LLMProvider) -> None:
        self.primary = primary
        self.fallback = fallback
        self.model = primary.model

    async def complete(
        self,
        messages: list[LLMMessage],
        tools: list[dict[str, Any]] | None = None,
        temperature: float = 0.2,
        max_tokens: int = 1024,
    ) -> LLMResponse:
        try:
            return await self.primary.complete(
                messages=messages,
                tools=tools,
                temperature=temperature,
                max_tokens=max_tokens,
            )
        except Exception as primary_exc:
            if not _should_fallback(primary_exc):
                raise
            log.warning(
                "llm_provider_fallback",
                primary=self.primary.name,
                fallback=self.fallback.name,
                error=str(primary_exc),
            )
            try:
                return await self.fallback.complete(
                    messages=messages,
                    tools=tools,
                    temperature=temperature,
                    max_tokens=max_tokens,
                )
            except Exception:
                # If the fallback also fails, surface the original primary error.
                raise primary_exc from None


def _should_fallback(exc: BaseException) -> bool:
    if isinstance(exc, (httpx.TimeoutException, asyncio.TimeoutError, httpx.ConnectError)):
        return True
    if isinstance(exc, httpx.HTTPStatusError):
        status = exc.response.status_code
        return status == 429 or status >= 500
    return False

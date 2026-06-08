from __future__ import annotations

from typing import Any

import httpx
import pytest

from app.llm.base import LLMMessage, LLMResponse
from app.llm.fallback_provider import FallbackProvider


class _FakeProvider:
    def __init__(
        self,
        name: str,
        *,
        response: LLMResponse | None = None,
        exc: BaseException | None = None,
    ) -> None:
        self.name = name
        self.model = "fake-model"
        self._response = response
        self._exc = exc
        self.calls = 0

    async def complete(
        self,
        messages: list[LLMMessage],
        tools: list[dict[str, Any]] | None = None,
        temperature: float = 0.2,
        max_tokens: int = 1024,
    ) -> LLMResponse:
        self.calls += 1
        if self._exc is not None:
            raise self._exc
        assert self._response is not None
        return self._response


def _resp(content: str) -> LLMResponse:
    return LLMResponse(content=content, model="fake-model", finish_reason="stop")


def _status_error(code: int) -> httpx.HTTPStatusError:
    req = httpx.Request("POST", "https://api.groq.com/openai/v1/chat/completions")
    return httpx.HTTPStatusError(
        f"HTTP {code}", request=req, response=httpx.Response(code, request=req),
    )


MSGS = [LLMMessage(role="user", content="hi")]


async def test_happy_path_primary_only() -> None:
    primary = _FakeProvider("groq", response=_resp("primary"))
    fb = _FakeProvider("ollama", response=_resp("fallback"))
    out = await FallbackProvider(primary=primary, fallback=fb).complete(MSGS)
    assert out.content == "primary"
    assert primary.calls == 1
    assert fb.calls == 0


async def test_429_triggers_fallback() -> None:
    primary = _FakeProvider("groq", exc=_status_error(429))
    fb = _FakeProvider("ollama", response=_resp("fallback"))
    out = await FallbackProvider(primary=primary, fallback=fb).complete(MSGS)
    assert out.content == "fallback"
    assert fb.calls == 1


async def test_503_triggers_fallback() -> None:
    primary = _FakeProvider("groq", exc=_status_error(503))
    fb = _FakeProvider("ollama", response=_resp("fallback"))
    out = await FallbackProvider(primary=primary, fallback=fb).complete(MSGS)
    assert out.content == "fallback"
    assert fb.calls == 1


async def test_timeout_triggers_fallback() -> None:
    primary = _FakeProvider("groq", exc=httpx.TimeoutException("timed out"))
    fb = _FakeProvider("ollama", response=_resp("fallback"))
    out = await FallbackProvider(primary=primary, fallback=fb).complete(MSGS)
    assert out.content == "fallback"
    assert fb.calls == 1


async def test_connect_error_triggers_fallback() -> None:
    primary = _FakeProvider("groq", exc=httpx.ConnectError("no route"))
    fb = _FakeProvider("ollama", response=_resp("fallback"))
    out = await FallbackProvider(primary=primary, fallback=fb).complete(MSGS)
    assert out.content == "fallback"
    assert fb.calls == 1


async def test_400_does_not_fallback() -> None:
    primary = _FakeProvider("groq", exc=_status_error(400))
    fb = _FakeProvider("ollama", response=_resp("fallback"))
    with pytest.raises(httpx.HTTPStatusError) as ei:
        await FallbackProvider(primary=primary, fallback=fb).complete(MSGS)
    assert ei.value.response.status_code == 400
    assert fb.calls == 0


async def test_both_fail_raises_original_error() -> None:
    primary = _FakeProvider("groq", exc=_status_error(429))
    fb = _FakeProvider("ollama", exc=httpx.ConnectError("fallback down"))
    with pytest.raises(httpx.HTTPStatusError) as ei:
        await FallbackProvider(primary=primary, fallback=fb).complete(MSGS)
    # The original primary (429) is surfaced, not the fallback's ConnectError.
    assert ei.value.response.status_code == 429
    assert fb.calls == 1

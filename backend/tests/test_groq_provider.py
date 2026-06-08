from __future__ import annotations

from typing import Any

import httpx
import pytest

from app.llm.base import LLMMessage
from app.llm.groq_provider import GroqProvider


def _install_fake_client(
    monkeypatch: pytest.MonkeyPatch,
    response: httpx.Response,
    captured: dict[str, Any],
) -> None:
    class FakeAsyncClient:
        def __init__(self, *args: Any, **kwargs: Any) -> None:
            pass

        async def __aenter__(self) -> FakeAsyncClient:
            return self

        async def __aexit__(self, *args: Any) -> bool:
            return False

        async def post(
            self,
            url: str,
            json: dict[str, Any] | None = None,
            headers: dict[str, str] | None = None,
        ) -> httpx.Response:
            captured["url"] = url
            captured["json"] = json
            captured["headers"] = headers
            return response

    monkeypatch.setattr("app.llm.groq_provider.httpx.AsyncClient", FakeAsyncClient)


async def test_groq_request_shape_and_response(monkeypatch: pytest.MonkeyPatch) -> None:
    captured: dict[str, Any] = {}
    payload = {
        "choices": [{"message": {"content": "hello"}, "finish_reason": "stop"}],
        "usage": {"prompt_tokens": 5, "completion_tokens": 2},
    }
    resp = httpx.Response(
        200,
        json=payload,
        request=httpx.Request("POST", "https://api.groq.com/openai/v1/chat/completions"),
    )
    _install_fake_client(monkeypatch, resp, captured)

    provider = GroqProvider(api_key="gsk_test", model="llama-3.3-70b-versatile")
    out = await provider.complete(
        [LLMMessage(role="user", content="hi")], temperature=0.5, max_tokens=64,
    )

    # Response parsing
    assert out.content == "hello"
    assert out.tokens_in == 5
    assert out.tokens_out == 2
    assert out.finish_reason == "stop"
    assert out.model == "llama-3.3-70b-versatile"

    # Request shape
    assert captured["url"].endswith("/chat/completions")
    body = captured["json"]
    assert body["model"] == "llama-3.3-70b-versatile"
    assert body["messages"] == [{"role": "user", "content": "hi"}]
    assert body["max_tokens"] == 64
    assert body["temperature"] == 0.5
    assert captured["headers"]["Authorization"] == "Bearer gsk_test"


async def test_groq_parses_tool_calls(monkeypatch: pytest.MonkeyPatch) -> None:
    captured: dict[str, Any] = {}
    payload = {
        "choices": [
            {
                "message": {
                    "content": "",
                    "tool_calls": [
                        {
                            "id": "call_1",
                            "function": {
                                "name": "web_search",
                                "arguments": '{"q": "cats"}',
                            },
                        }
                    ],
                },
                "finish_reason": "tool_calls",
            }
        ],
        "usage": {"prompt_tokens": 1, "completion_tokens": 1},
    }
    resp = httpx.Response(
        200,
        json=payload,
        request=httpx.Request("POST", "https://api.groq.com/openai/v1/chat/completions"),
    )
    _install_fake_client(monkeypatch, resp, captured)

    provider = GroqProvider(api_key="k", model="m")
    out = await provider.complete(
        [LLMMessage(role="user", content="find cats")],
        tools=[{"function": {"name": "web_search", "parameters": {}}}],
    )

    assert out.finish_reason == "tool_calls"
    assert len(out.tool_calls) == 1
    assert out.tool_calls[0].name == "web_search"
    assert out.tool_calls[0].arguments == {"q": "cats"}
    assert "tools" in captured["json"]
    assert captured["json"]["tool_choice"] == "auto"


async def test_groq_missing_key_returns_error() -> None:
    provider = GroqProvider(api_key="", model="m")
    out = await provider.complete([LLMMessage(role="user", content="hi")])
    assert out.finish_reason == "error"
    assert "missing" in out.content

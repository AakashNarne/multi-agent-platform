from __future__ import annotations

from app.llm import LLMMessage
from app.llm.stub import StubLLMProvider


async def test_stub_echoes_user_message() -> None:
    provider = StubLLMProvider()
    response = await provider.complete(
        messages=[
            LLMMessage(role="system", content="be helpful"),
            LLMMessage(role="user", content="hello"),
        ]
    )
    assert response.content.startswith("[stub] hello")
    assert response.finish_reason == "stop"
    assert response.tokens_in > 0
    assert response.tokens_out > 0


async def test_stub_emits_tool_call_when_directed() -> None:
    provider = StubLLMProvider()
    response = await provider.complete(
        messages=[
            LLMMessage(role="user", content='USE_TOOL:web_search:{"query":"hello"}'),
        ],
        tools=[{"type": "function", "function": {"name": "web_search", "parameters": {}}}],
    )
    assert response.finish_reason == "tool_calls"
    assert len(response.tool_calls) == 1
    assert response.tool_calls[0].name == "web_search"
    assert response.tool_calls[0].arguments == {"query": "hello"}


async def test_stub_handles_empty_input() -> None:
    provider = StubLLMProvider()
    response = await provider.complete(messages=[])
    assert "[stub]" in response.content

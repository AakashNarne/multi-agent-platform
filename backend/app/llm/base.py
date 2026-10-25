from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any, Literal, Protocol


@dataclass(slots=True)
class LLMMessage:
    role: Literal["system", "user", "assistant", "tool"]
    content: str
    tool_calls: list[ToolCall] | None = None
    tool_call_id: str | None = None


@dataclass(slots=True)
class ToolCall:
    id: str
    name: str
    arguments: dict[str, Any] = field(default_factory=dict)


@dataclass(slots=True)
class LLMResponse:
    content: str
    tool_calls: list[ToolCall] = field(default_factory=list)
    tokens_in: int = 0
    tokens_out: int = 0
    latency_ms: int = 0
    model: str = ""
    finish_reason: Literal["stop", "tool_calls", "length", "error"] = "stop"


class LLMProviderError(RuntimeError):
    """A provider reported failure in-band (``finish_reason == "error"``).

    Adapters return their failures as an ``LLMResponse`` rather than raising,
    so the fallback provider can try the next one. Once a response like that
    reaches the agent runtime it is a failed run, never a reply.
    """


class LLMProvider(Protocol):
    """Async LLM provider contract. Adapters live in app.llm.*"""

    name: str
    model: str

    async def complete(
        self,
        messages: list[LLMMessage],
        tools: list[dict[str, Any]] | None = None,
        temperature: float = 0.2,
        max_tokens: int = 1024,
    ) -> LLMResponse:
        ...

from __future__ import annotations

import time
import uuid
from typing import Any

from app.core.logging import get_logger
from app.llm.base import LLMMessage, LLMResponse, ToolCall

log = get_logger(__name__)


class AnthropicProvider:
    """Adapter for Anthropic's Messages API (Claude).

    Conventions vs other providers:
      - System messages collapse into the top-level `system` parameter,
        not into the messages list.
      - Tool use comes back as content blocks of type `tool_use`; tool
        results are sent back as `tool_result` content blocks on a user
        message keyed by `tool_use_id`.
    """

    name: str = "anthropic"

    def __init__(self, *, api_key: str, model: str) -> None:
        self.api_key = api_key
        self.model = model

    async def complete(
        self,
        messages: list[LLMMessage],
        tools: list[dict[str, Any]] | None = None,
        temperature: float = 0.2,
        max_tokens: int = 1024,
    ) -> LLMResponse:
        if not self.api_key:
            return _error_response(self.model, "anthropic_api_key missing")

        try:
            from anthropic import AsyncAnthropic
        except ImportError:
            return _error_response(
                self.model,
                "anthropic SDK not installed — `pip install anthropic`",
            )

        client = AsyncAnthropic(api_key=self.api_key)

        system_prompt, msg_payload = _split_system_and_convert(messages)
        tools_payload = (
            [_to_anthropic_tool(t) for t in tools] if tools else None
        )

        started = time.perf_counter()
        try:
            kwargs: dict[str, Any] = {
                "model": self.model,
                "max_tokens": max_tokens,
                "temperature": temperature,
                "messages": msg_payload,
            }
            if system_prompt:
                kwargs["system"] = system_prompt
            if tools_payload:
                kwargs["tools"] = tools_payload
            response = await client.messages.create(**kwargs)
        except Exception as exc:
            log.warning("anthropic_call_failed", error=str(exc))
            return _error_response(self.model, f"anthropic call failed: {exc}")

        elapsed_ms = int((time.perf_counter() - started) * 1000)

        text_chunks: list[str] = []
        tool_calls: list[ToolCall] = []
        for block in response.content:
            kind = getattr(block, "type", None)
            if kind == "text":
                text_chunks.append(getattr(block, "text", "") or "")
            elif kind == "tool_use":
                tool_calls.append(
                    ToolCall(
                        id=getattr(block, "id", f"call_{uuid.uuid4().hex[:8]}"),
                        name=getattr(block, "name", ""),
                        arguments=dict(getattr(block, "input", {}) or {}),
                    )
                )

        usage = getattr(response, "usage", None)
        finish_reason: str = getattr(response, "stop_reason", None) or "stop"
        normalized = (
            "tool_calls" if tool_calls
            else "length" if finish_reason == "max_tokens"
            else "stop"
        )

        return LLMResponse(
            content="".join(text_chunks),
            tool_calls=tool_calls,
            tokens_in=int(getattr(usage, "input_tokens", 0) or 0) if usage else 0,
            tokens_out=int(getattr(usage, "output_tokens", 0) or 0) if usage else 0,
            latency_ms=elapsed_ms,
            model=self.model,
            finish_reason=normalized,  # type: ignore[arg-type]
        )


def _split_system_and_convert(
    messages: list[LLMMessage],
) -> tuple[str, list[dict[str, Any]]]:
    """Anthropic wants system separately and message roles limited to
    user/assistant. Tool results piggy-back on user messages as
    `tool_result` content blocks."""

    system_parts: list[str] = []
    out: list[dict[str, Any]] = []
    for m in messages:
        if m.role == "system":
            system_parts.append(m.content)
            continue
        if m.role == "tool":
            out.append(
                {
                    "role": "user",
                    "content": [
                        {
                            "type": "tool_result",
                            "tool_use_id": m.tool_call_id or "",
                            "content": m.content,
                        }
                    ],
                }
            )
            continue
        if m.role == "assistant" and m.tool_calls:
            blocks: list[dict[str, Any]] = []
            if m.content:
                blocks.append({"type": "text", "text": m.content})
            for tc in m.tool_calls:
                blocks.append(
                    {
                        "type": "tool_use",
                        "id": tc.id,
                        "name": tc.name,
                        "input": tc.arguments,
                    }
                )
            out.append({"role": "assistant", "content": blocks})
            continue
        out.append({"role": m.role, "content": m.content})
    return "\n\n".join(system_parts), out


def _to_anthropic_tool(tool: dict[str, Any]) -> dict[str, Any]:
    """Convert our OpenAI-shaped tool schema to Anthropic's expected shape."""

    fn = tool.get("function") if "function" in tool else tool
    if not isinstance(fn, dict):
        return {}
    return {
        "name": fn.get("name", ""),
        "description": fn.get("description", ""),
        "input_schema": fn.get("parameters", {"type": "object", "properties": {}}),
    }


def _error_response(model: str, msg: str) -> LLMResponse:
    return LLMResponse(
        content=f"[anthropic error] {msg}",
        tool_calls=[],
        tokens_in=0,
        tokens_out=0,
        latency_ms=0,
        model=model,
        finish_reason="error",
    )

from __future__ import annotations

import json
import time
import uuid
from typing import Any

from app.core.logging import get_logger
from app.llm.base import LLMMessage, LLMResponse, ToolCall

log = get_logger(__name__)


class OpenAIProvider:
    """Adapter for OpenAI's Chat Completions API. Also serves OpenRouter and
    any other OpenAI-compatible endpoint by passing `base_url`.

    OpenAI's tool-call shape is the de-facto industry baseline; our internal
    `ToolCall` mirrors it directly, so this adapter is the thinnest of the
    bunch.
    """

    name: str = "openai"

    def __init__(
        self, *, api_key: str, model: str, base_url: str | None = None,
    ) -> None:
        self.api_key = api_key
        self.model = model
        self.base_url = base_url

    async def complete(
        self,
        messages: list[LLMMessage],
        tools: list[dict[str, Any]] | None = None,
        temperature: float = 0.2,
        max_tokens: int = 1024,
    ) -> LLMResponse:
        if not self.api_key:
            return _error_response(self.model, "openai_api_key missing")

        try:
            from openai import AsyncOpenAI
        except ImportError:
            return _error_response(
                self.model,
                "openai SDK not installed — `pip install openai`",
            )

        client = AsyncOpenAI(api_key=self.api_key, base_url=self.base_url or None)

        msg_payload = [_to_openai_message(m) for m in messages]
        tools_payload = [_to_openai_tool(t) for t in tools] if tools else None

        started = time.perf_counter()
        try:
            kwargs: dict[str, Any] = {
                "model": self.model,
                "messages": msg_payload,
                "max_tokens": max_tokens,
                "temperature": temperature,
            }
            if tools_payload:
                kwargs["tools"] = tools_payload
                kwargs["tool_choice"] = "auto"
            response = await client.chat.completions.create(**kwargs)
        except Exception as exc:
            log.warning("openai_call_failed", error=str(exc))
            return _error_response(self.model, f"openai call failed: {exc}")

        elapsed_ms = int((time.perf_counter() - started) * 1000)
        choice = response.choices[0] if response.choices else None
        msg = choice.message if choice else None

        tool_calls: list[ToolCall] = []
        if msg is not None:
            for tc in msg.tool_calls or []:
                args_raw = tc.function.arguments if tc.function else "{}"
                try:
                    args = json.loads(args_raw) if isinstance(args_raw, str) else dict(args_raw or {})
                except json.JSONDecodeError:
                    args = {"_raw": args_raw}
                tool_calls.append(
                    ToolCall(
                        id=tc.id or f"call_{uuid.uuid4().hex[:8]}",
                        name=tc.function.name if tc.function else "",
                        arguments=args if isinstance(args, dict) else {},
                    )
                )

        usage = getattr(response, "usage", None)
        finish_reason_raw = choice.finish_reason if choice else "stop"
        normalized = (
            "tool_calls" if tool_calls
            else "length" if finish_reason_raw == "length"
            else "stop"
        )

        return LLMResponse(
            content=(msg.content if msg and msg.content else ""),
            tool_calls=tool_calls,
            tokens_in=int(getattr(usage, "prompt_tokens", 0) or 0) if usage else 0,
            tokens_out=int(getattr(usage, "completion_tokens", 0) or 0) if usage else 0,
            latency_ms=elapsed_ms,
            model=self.model,
            finish_reason=normalized,  # type: ignore[arg-type]
        )


def _to_openai_message(m: LLMMessage) -> dict[str, Any]:
    """Map our internal LLMMessage onto OpenAI's expected shape."""

    if m.role == "tool":
        return {
            "role": "tool",
            "content": m.content,
            "tool_call_id": m.tool_call_id or "",
        }
    if m.role == "assistant" and m.tool_calls:
        return {
            "role": "assistant",
            "content": m.content,
            "tool_calls": [
                {
                    "id": tc.id,
                    "type": "function",
                    "function": {
                        "name": tc.name,
                        "arguments": json.dumps(tc.arguments),
                    },
                }
                for tc in m.tool_calls
            ],
        }
    return {"role": m.role, "content": m.content}


def _to_openai_tool(tool: dict[str, Any]) -> dict[str, Any]:
    """Idempotent — our internal tool schema is already OpenAI-shaped, but
    accept a bare function dict too for symmetry with the other adapters."""

    if "function" in tool:
        return tool
    return {"type": "function", "function": tool}


def _error_response(model: str, msg: str) -> LLMResponse:
    return LLMResponse(
        content=f"[openai error] {msg}",
        tool_calls=[],
        tokens_in=0,
        tokens_out=0,
        latency_ms=0,
        model=model,
        finish_reason="error",
    )

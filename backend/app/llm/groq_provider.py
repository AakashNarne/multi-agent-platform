from __future__ import annotations

import json
import time
import uuid
from typing import Any, Literal
from wsgiref import headers

import httpx

from app.llm.base import LLMMessage, LLMResponse, ToolCall

GROQ_BASE_URL = "https://api.groq.com/openai/v1"
_TIMEOUT_SECONDS = 60.0

FinishReason = Literal["stop", "tool_calls", "length", "error"]


class GroqProvider:
    """Adapter for Groq's OpenAI-compatible Chat Completions API.

    Unlike the other adapters, transport and HTTP-status failures are NOT
    swallowed here — they propagate so a FallbackProvider can decide whether
    to retry on a secondary provider. A missing API key is a configuration
    error, not a transient failure, so it returns an error response instead.
    """

    name: str = "groq"

    def __init__(
        self, *, api_key: str, model: str, base_url: str = GROQ_BASE_URL,
    ) -> None:
        self.api_key = api_key
        self.model = model
        self.base_url = base_url.rstrip("/")

    async def complete(
        self,
        messages: list[LLMMessage],
        tools: list[dict[str, Any]] | None = None,
        temperature: float = 0.2,
        max_tokens: int = 1024,
    ) -> LLMResponse:
        if not self.api_key:
            return _error_response(self.model, "groq_api_key missing")

        body: dict[str, Any] = {
            "model": self.model,
            "messages": [_to_openai_message(m) for m in messages],
            "max_tokens": max_tokens,
            "temperature": temperature,
        }
        if tools:
            body["tools"] = [_to_openai_tool(t) for t in tools]
            body["tool_choice"] = "auto"

        headers = {
            "Authorization": f"Bearer {self.api_key}",
            "Content-Type": "application/json",
        }

        started = time.perf_counter()
        async with httpx.AsyncClient(timeout=_TIMEOUT_SECONDS) as client:
            resp = await client.post(
                f"{self.base_url}/chat/completions", json=body, headers=headers,
            )
            if resp.status_code >= 400:
                raise httpx.HTTPStatusError(
                    f"groq {resp.status_code}: {resp.text[:500]}",
                    request=resp.request,
                    response=resp,
                )
            data: dict[str, Any] = resp.json()
        elapsed_ms = int((time.perf_counter() - started) * 1000)

        choices = data.get("choices") or []
        msg: dict[str, Any] = choices[0].get("message", {}) if choices else {}

        tool_calls: list[ToolCall] = []
        for tc in msg.get("tool_calls") or []:
            fn = tc.get("function", {}) if isinstance(tc, dict) else {}
            args_raw = fn.get("arguments", "{}")
            try:
                parsed = (
                    json.loads(args_raw)
                    if isinstance(args_raw, str)
                    else dict(args_raw or {})
                )
            except json.JSONDecodeError:
                parsed = {"_raw": args_raw}
            tool_calls.append(
                ToolCall(
                    id=tc.get("id") or f"call_{uuid.uuid4().hex[:8]}",
                    name=fn.get("name", ""),
                    arguments=parsed if isinstance(parsed, dict) else {},
                )
            )

        usage: dict[str, Any] = data.get("usage") or {}
        finish_raw = choices[0].get("finish_reason") if choices else "stop"

        finish_reason: FinishReason
        if tool_calls:
            finish_reason = "tool_calls"
        elif finish_raw == "length":
            finish_reason = "length"
        else:
            finish_reason = "stop"

        return LLMResponse(
            content=msg.get("content") or "",
            tool_calls=tool_calls,
            tokens_in=int(usage.get("prompt_tokens") or 0),
            tokens_out=int(usage.get("completion_tokens") or 0),
            latency_ms=elapsed_ms,
            model=self.model,
            finish_reason=finish_reason,
        )


def _to_openai_message(m: LLMMessage) -> dict[str, Any]:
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
    if "function" in tool:
        return tool
    return {"type": "function", "function": tool}


def _error_response(model: str, msg: str) -> LLMResponse:
    return LLMResponse(
        content=f"[groq error] {msg}",
        tool_calls=[],
        tokens_in=0,
        tokens_out=0,
        latency_ms=0,
        model=model,
        finish_reason="error",
    )

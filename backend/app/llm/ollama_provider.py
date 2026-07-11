from __future__ import annotations

import time
import uuid
from typing import Any

import httpx

from app.core.logging import get_logger
from app.llm.base import LLMMessage, LLMResponse, ToolCall

log = get_logger(__name__)


class OllamaProvider:
    """Adapter for a local Ollama server (`/api/chat`).

    Newer Ollama (>=0.3.x) supports a `tools` field on `/api/chat` for models
    that advertise tool calling (Llama 3.1+, Mistral, Qwen, ...). For models
    without native tool calling, the StubLLMProvider's `USE_TOOL:` protocol
    still works because Ollama just echoes back model text.
    """

    name: str = "ollama"

    def __init__(self, *, host: str, model: str) -> None:
        self.host = host.rstrip("/")
        self.model = model

    async def complete(
        self,
        messages: list[LLMMessage],
        tools: list[dict[str, Any]] | None = None,
        temperature: float = 0.2,
        max_tokens: int = 1024,
    ) -> LLMResponse:
        msg_payload = [_to_ollama_message(m) for m in messages]
        body: dict[str, Any] = {
            "model": self.model,
            "messages": msg_payload,
            "stream": False,
            "options": {
                "temperature": temperature,
                "num_predict": max_tokens,
            },
        }
        if tools:
            body["tools"] = [_to_ollama_tool(t) for t in tools]

        started = time.perf_counter()
        try:
            async with httpx.AsyncClient(timeout=180.0) as client:
                resp = await client.post(f"{self.host}/api/chat", json=body)
                resp.raise_for_status()
                data: dict[str, Any] = resp.json()
        except Exception as exc:
            log.warning("ollama_call_failed", error=str(exc))
            return _error_response(self.model, f"ollama call failed: {exc}")

        elapsed_ms = int((time.perf_counter() - started) * 1000)
        msg = data.get("message", {}) if isinstance(data, dict) else {}

        tool_calls: list[ToolCall] = []
        for tc in msg.get("tool_calls") or []:
            fn = tc.get("function", {}) if isinstance(tc, dict) else {}
            args = fn.get("arguments", {})
            if not isinstance(args, dict):
                args = {}
            tool_calls.append(
                ToolCall(
                    id=tc.get("id") or f"call_{uuid.uuid4().hex[:8]}",
                    name=fn.get("name", ""),
                    arguments=args,
                )
            )

        finish_raw = data.get("done_reason") or "stop"
        normalized = (
            "tool_calls" if tool_calls
            else "length" if finish_raw == "length"
            else "stop"
        )

        content = msg.get("content", "") or ""
        if not content and normalized == "length":
            # Thinking-capable models (deepseek-r1, qwen3, ...) emit reasoning
            # under `message.thinking` separately from `message.content`. If
            # num_predict ran out mid-thought, content is legitimately empty
            # even though real tokens were generated — surface the thinking
            # text instead of a silent blank response.
            thinking = (msg.get("thinking") or "").strip()
            if thinking:
                content = (
                    "[response cut off before the model finished — raw "
                    f"reasoning below]\n\n{thinking}"
                )

        return LLMResponse(
            content=content,
            tool_calls=tool_calls,
            tokens_in=int(data.get("prompt_eval_count") or 0),
            tokens_out=int(data.get("eval_count") or 0),
            latency_ms=elapsed_ms,
            model=self.model,
            finish_reason=normalized,  # type: ignore[arg-type]
        )


def _to_ollama_message(m: LLMMessage) -> dict[str, Any]:
    if m.role == "tool":
        # Ollama treats tool results as role "tool"; tool_call_id is preserved
        # under `tool_call_id` when present.
        out: dict[str, Any] = {"role": "tool", "content": m.content}
        if m.tool_call_id:
            out["tool_call_id"] = m.tool_call_id
        return out
    if m.role == "assistant" and m.tool_calls:
        return {
            "role": "assistant",
            "content": m.content,
            "tool_calls": [
                {
                    "id": tc.id,
                    "function": {"name": tc.name, "arguments": tc.arguments},
                }
                for tc in m.tool_calls
            ],
        }
    return {"role": m.role, "content": m.content}


def _to_ollama_tool(tool: dict[str, Any]) -> dict[str, Any]:
    """Ollama accepts OpenAI-shaped tool schemas verbatim."""

    if "function" in tool:
        return tool
    return {"type": "function", "function": tool}


def _error_response(model: str, msg: str) -> LLMResponse:
    return LLMResponse(
        content=f"[ollama error] {msg}",
        tool_calls=[],
        tokens_in=0,
        tokens_out=0,
        latency_ms=0,
        model=model,
        finish_reason="error",
    )

from __future__ import annotations

import re
import time
import uuid
from typing import Any

from app.llm.base import LLMMessage, LLMResponse, ToolCall

# Stub provider used in Phases 3-12. Replaced by real adapters in Phase 13.
#
# Behaviour:
#   - If the most recent message is a tool result, summarise it and stop. This
#     prevents infinite tool-call loops when the stub is used with tool-enabled
#     agents (a real LLM would see the tool output and write a final answer).
#   - Else, if the latest user message matches "USE_TOOL:<name>:<json args>"
#     and tools are available, emit that as a tool call.
#   - Otherwise echo the last user message prefixed with "[stub]".
#
# Token counts are computed by whitespace splitting (rough but deterministic).
_TOOL_CALL_RE = re.compile(r"^USE_TOOL:(?P<name>[a-z_]+):(?P<args>.*)$", re.DOTALL)
_PREVIEW_CHARS = 240


class StubLLMProvider:
    name: str = "stub"
    model: str = "stub-echo-1"

    async def complete(
        self,
        messages: list[LLMMessage],
        tools: list[dict[str, Any]] | None = None,
        temperature: float = 0.2,
        max_tokens: int = 1024,
    ) -> LLMResponse:
        started = time.perf_counter()
        tokens_in = sum(len(m.content.split()) for m in messages)

        # If a tool just returned, finalise with a short preview.
        last_msg = messages[-1] if messages else None
        if last_msg is not None and last_msg.role == "tool":
            preview = last_msg.content.replace("\n", " ").strip()
            if len(preview) > _PREVIEW_CHARS:
                preview = preview[:_PREVIEW_CHARS].rstrip() + "..."
            content = f"[stub] tool result received: {preview}" if preview else "[stub] tool returned empty result"
            tokens_out = len(content.split())
            elapsed_ms = int((time.perf_counter() - started) * 1000)
            return LLMResponse(
                content=content,
                tool_calls=[],
                tokens_in=tokens_in,
                tokens_out=tokens_out,
                latency_ms=elapsed_ms,
                model=self.model,
                finish_reason="stop",
            )

        last_user = next(
            (m.content for m in reversed(messages) if m.role == "user"),
            "",
        )

        match = _TOOL_CALL_RE.match(last_user.strip())
        if match and tools:
            tool_call = ToolCall(
                id=f"call_{uuid.uuid4().hex[:8]}",
                name=match.group("name"),
                arguments=_safe_parse_args(match.group("args")),
            )
            elapsed_ms = int((time.perf_counter() - started) * 1000)
            return LLMResponse(
                content="",
                tool_calls=[tool_call],
                tokens_in=tokens_in,
                tokens_out=0,
                latency_ms=elapsed_ms,
                model=self.model,
                finish_reason="tool_calls",
            )

        content = f"[stub] {last_user}".strip() or "[stub] (no input)"
        tokens_out = len(content.split())
        elapsed_ms = int((time.perf_counter() - started) * 1000)
        return LLMResponse(
            content=content,
            tool_calls=[],
            tokens_in=tokens_in,
            tokens_out=tokens_out,
            latency_ms=elapsed_ms,
            model=self.model,
            finish_reason="stop",
        )


def _safe_parse_args(raw: str) -> dict[str, Any]:
    import json

    try:
        parsed = json.loads(raw)
    except json.JSONDecodeError:
        return {"input": raw}
    if isinstance(parsed, dict):
        return parsed
    return {"input": parsed}

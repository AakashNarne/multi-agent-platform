from __future__ import annotations

import asyncio
import time
import uuid
from typing import Any

from app.core.logging import get_logger
from app.llm.base import LLMMessage, LLMResponse, ToolCall

log = get_logger(__name__)


class GeminiProvider:
    """Adapter for Google's Gemini API via `google-generativeai`.

    Conventions vs other providers:
      - System messages become `system_instruction` on the model.
      - Roles are `user` / `model` (we map assistant→model).
      - Tool calls come back as `function_call` parts; results are sent back
        as `function_response` parts on a `user`-role message.
      - The SDK's `generate_content` is synchronous, so we run it on a thread.
    """

    name: str = "gemini"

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
            return _error_response(self.model, "gemini_api_key missing")

        try:
            import google.generativeai as genai
        except ImportError:
            return _error_response(
                self.model,
                "google-generativeai not installed — `pip install google-generativeai`",
            )

        genai.configure(api_key=self.api_key)  # type: ignore[attr-defined]

        system_prompt, msg_payload = _split_system_and_convert(messages)
        gen_tools = (
            [genai.protos.Tool(function_declarations=[_to_gemini_func(t) for t in tools])]
            if tools
            else None
        )

        model = genai.GenerativeModel(  # type: ignore[attr-defined]
            model_name=self.model,
            system_instruction=system_prompt if system_prompt else None,
            tools=gen_tools,
            generation_config={
                "max_output_tokens": max_tokens,
                "temperature": temperature,
            },
        )

        started = time.perf_counter()
        try:
            response = await asyncio.to_thread(
                model.generate_content, msg_payload,
            )
        except Exception as exc:
            log.warning("gemini_call_failed", error=str(exc))
            return _error_response(self.model, f"gemini call failed: {exc}")

        elapsed_ms = int((time.perf_counter() - started) * 1000)

        text_chunks: list[str] = []
        tool_calls: list[ToolCall] = []
        try:
            candidate = response.candidates[0]
            for part in candidate.content.parts:
                if hasattr(part, "text") and part.text:
                    text_chunks.append(part.text)
                fc = getattr(part, "function_call", None)
                if fc is not None and bool(getattr(fc, "name", None)):
                    tool_calls.append(
                        ToolCall(
                            id=f"call_{uuid.uuid4().hex[:8]}",
                            name=fc.name,
                            arguments=_proto_args_to_dict(getattr(fc, "args", None)),
                        )
                    )
        except (AttributeError, IndexError):
            pass

        usage = getattr(response, "usage_metadata", None)
        normalized = "tool_calls" if tool_calls else "stop"

        return LLMResponse(
            content="".join(text_chunks),
            tool_calls=tool_calls,
            tokens_in=int(getattr(usage, "prompt_token_count", 0) or 0) if usage else 0,
            tokens_out=int(getattr(usage, "candidates_token_count", 0) or 0) if usage else 0,
            latency_ms=elapsed_ms,
            model=self.model,
            finish_reason=normalized,  # type: ignore[arg-type]
        )


def _split_system_and_convert(
    messages: list[LLMMessage],
) -> tuple[str, list[dict[str, Any]]]:
    """Gemini wants system out-of-band and roles as user/model. Tool results
    ride on a user-role message as a `function_response` part."""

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
                    "parts": [
                        {
                            "function_response": {
                                "name": m.tool_call_id or "tool",
                                "response": {"content": m.content},
                            }
                        }
                    ],
                }
            )
            continue
        if m.role == "assistant" and m.tool_calls:
            parts: list[dict[str, Any]] = []
            if m.content:
                parts.append({"text": m.content})
            for tc in m.tool_calls:
                parts.append(
                    {"function_call": {"name": tc.name, "args": tc.arguments}}
                )
            out.append({"role": "model", "parts": parts})
            continue
        role = "model" if m.role == "assistant" else "user"
        out.append({"role": role, "parts": [{"text": m.content}]})
    return "\n\n".join(system_parts), out


def _to_gemini_func(tool: dict[str, Any]) -> dict[str, Any]:
    fn = tool.get("function") if "function" in tool else tool
    if not isinstance(fn, dict):
        return {}
    return {
        "name": fn.get("name", ""),
        "description": fn.get("description", ""),
        "parameters": fn.get("parameters", {"type": "object", "properties": {}}),
    }


def _proto_args_to_dict(args: Any) -> dict[str, Any]:
    """Gemini returns args as a proto MapComposite; normalise to a plain dict
    so downstream callers don't depend on the protobuf machinery."""

    if args is None:
        return {}
    if isinstance(args, dict):
        return dict(args)
    try:
        return {k: args[k] for k in args}
    except (TypeError, KeyError):
        return {}


def _error_response(model: str, msg: str) -> LLMResponse:
    return LLMResponse(
        content=f"[gemini error] {msg}",
        tool_calls=[],
        tokens_in=0,
        tokens_out=0,
        latency_ms=0,
        model=model,
        finish_reason="error",
    )

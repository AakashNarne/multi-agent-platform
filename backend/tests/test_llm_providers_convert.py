"""Pure-Python tests for each provider's message + tool conversion helpers.
Network and SDK calls are exercised in tests/test_llm_providers_mock.py."""

from __future__ import annotations

from app.llm.anthropic_provider import (
    _split_system_and_convert as anth_convert,
)
from app.llm.anthropic_provider import _to_anthropic_tool
from app.llm.base import LLMMessage, ToolCall
from app.llm.gemini_provider import (
    _split_system_and_convert as gem_convert,
)
from app.llm.gemini_provider import _to_gemini_func
from app.llm.ollama_provider import _to_ollama_message, _to_ollama_tool
from app.llm.openai_provider import _to_openai_message, _to_openai_tool

# -------- Anthropic --------


def test_anthropic_splits_system_messages_out() -> None:
    sys, msgs = anth_convert(
        [
            LLMMessage(role="system", content="be brief"),
            LLMMessage(role="user", content="hi"),
        ],
    )
    assert sys == "be brief"
    assert msgs == [{"role": "user", "content": "hi"}]


def test_anthropic_combines_multiple_system_messages() -> None:
    sys, _ = anth_convert(
        [
            LLMMessage(role="system", content="a"),
            LLMMessage(role="system", content="b"),
            LLMMessage(role="user", content="hi"),
        ],
    )
    assert sys == "a\n\nb"


def test_anthropic_tool_result_becomes_user_tool_result_block() -> None:
    _, msgs = anth_convert(
        [
            LLMMessage(role="tool", content="42", tool_call_id="call_x"),
        ],
    )
    assert msgs == [
        {
            "role": "user",
            "content": [
                {"type": "tool_result", "tool_use_id": "call_x", "content": "42"},
            ],
        }
    ]


def test_anthropic_assistant_with_tool_calls_emits_tool_use_blocks() -> None:
    _, msgs = anth_convert(
        [
            LLMMessage(
                role="assistant",
                content="thinking",
                tool_calls=[ToolCall(id="c1", name="add", arguments={"x": 1})],
            ),
        ],
    )
    assert msgs[0]["role"] == "assistant"
    blocks = msgs[0]["content"]
    assert blocks[0] == {"type": "text", "text": "thinking"}
    assert blocks[1] == {
        "type": "tool_use",
        "id": "c1",
        "name": "add",
        "input": {"x": 1},
    }


def test_anthropic_tool_schema_converts_to_input_schema() -> None:
    tool = {
        "type": "function",
        "function": {
            "name": "add",
            "description": "adds",
            "parameters": {"type": "object", "properties": {"x": {"type": "integer"}}},
        },
    }
    out = _to_anthropic_tool(tool)
    assert out["name"] == "add"
    assert out["description"] == "adds"
    assert out["input_schema"]["type"] == "object"


# -------- OpenAI --------


def test_openai_tool_role_carries_tool_call_id() -> None:
    msg = _to_openai_message(
        LLMMessage(role="tool", content="result", tool_call_id="call_z"),
    )
    assert msg == {"role": "tool", "content": "result", "tool_call_id": "call_z"}


def test_openai_assistant_tool_calls_serialise_arguments_as_json() -> None:
    msg = _to_openai_message(
        LLMMessage(
            role="assistant",
            content="",
            tool_calls=[ToolCall(id="c1", name="add", arguments={"x": 1})],
        ),
    )
    assert msg["role"] == "assistant"
    tcs = msg["tool_calls"]
    assert tcs[0]["function"]["name"] == "add"
    assert tcs[0]["function"]["arguments"] == '{"x": 1}'  # JSON string, not dict


def test_openai_tool_idempotent_when_already_wrapped() -> None:
    tool = {"type": "function", "function": {"name": "x", "parameters": {}}}
    assert _to_openai_tool(tool) == tool


def test_openai_tool_wraps_bare_function() -> None:
    out = _to_openai_tool({"name": "x", "parameters": {}})
    assert out == {"type": "function", "function": {"name": "x", "parameters": {}}}


# -------- Gemini --------


def test_gemini_renames_assistant_to_model() -> None:
    _, msgs = gem_convert([LLMMessage(role="assistant", content="hi")])
    assert msgs == [{"role": "model", "parts": [{"text": "hi"}]}]


def test_gemini_tool_result_becomes_user_function_response() -> None:
    _, msgs = gem_convert(
        [LLMMessage(role="tool", content="42", tool_call_id="add")],
    )
    assert msgs[0]["role"] == "user"
    fr = msgs[0]["parts"][0]["function_response"]
    assert fr["name"] == "add"
    assert fr["response"]["content"] == "42"


def test_gemini_function_call_uses_args_field() -> None:
    func = _to_gemini_func(
        {
            "type": "function",
            "function": {
                "name": "add",
                "description": "adds",
                "parameters": {"type": "object"},
            },
        },
    )
    assert func["name"] == "add"
    assert "parameters" in func


# -------- Ollama --------


def test_ollama_tool_role_includes_tool_call_id() -> None:
    msg = _to_ollama_message(
        LLMMessage(role="tool", content="result", tool_call_id="call_z"),
    )
    assert msg == {"role": "tool", "content": "result", "tool_call_id": "call_z"}


def test_ollama_assistant_keeps_arguments_as_object_not_string() -> None:
    """Unlike OpenAI, Ollama wants arguments as a real dict in the body."""

    msg = _to_ollama_message(
        LLMMessage(
            role="assistant",
            content="",
            tool_calls=[ToolCall(id="c1", name="add", arguments={"x": 1})],
        ),
    )
    assert msg["tool_calls"][0]["function"]["arguments"] == {"x": 1}


def test_ollama_tool_schema_wraps_bare_function() -> None:
    out = _to_ollama_tool({"name": "x", "parameters": {}})
    assert out == {"type": "function", "function": {"name": "x", "parameters": {}}}

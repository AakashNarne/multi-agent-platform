"""A provider that reports failure in-band must fail the run, not complete it.

Adapters return errors as ``LLMResponse(finish_reason="error")`` so the
fallback provider can move on. Before this was handled, the runtime saved the
error text as the agent's reply and marked the run ``completed``.
"""

from __future__ import annotations

import uuid
from types import SimpleNamespace
from typing import Any

import pytest

from app.agents.base import AgentSpec
from app.agents.runtime import AgentRuntime
from app.llm.base import LLMMessage, LLMResponse


class _ErrorProvider:
    name = "openai"
    model = "gpt-test"

    async def complete(self, **_: Any) -> LLMResponse:
        return LLMResponse(
            content="[openai error] openai call failed: Connection error.",
            model=self.model,
            finish_reason="error",
        )


class _OkProvider(_ErrorProvider):
    async def complete(self, **_: Any) -> LLMResponse:
        return LLMResponse(content="hello", model=self.model, finish_reason="stop")


class _FakeSession:
    def __init__(self, run: Any) -> None:
        self.run = run
        self.added: list[Any] = []

    async def get(self, _model: Any, _id: Any) -> Any:
        return self.run

    def add(self, obj: Any) -> None:
        self.added.append(obj)

    async def flush(self) -> None:
        return None


def _spec() -> AgentSpec:
    return AgentSpec(
        id=uuid.uuid4(), name="T", role="r", goals="g", instructions="i", tools=[],
    )


async def _run(provider: Any) -> tuple[Any, Any, _FakeSession]:
    run = SimpleNamespace(status="pending", error=None, output=None, completed_at=None, started_at=None)
    session = _FakeSession(run)
    runtime = AgentRuntime(session=session, provider=provider)  # type: ignore[arg-type]
    result = await runtime.run(spec=_spec(), run_id=uuid.uuid4(), user_input="hi")
    return result, run, session


@pytest.mark.asyncio
async def test_in_band_provider_error_fails_the_run() -> None:
    result, run, session = await _run(_ErrorProvider())
    assert result.status == "failed"
    assert run.status == "failed"
    assert result.error is not None
    assert "[openai error]" not in result.error
    assert "Connection error" in result.error
    # The error text was not saved as the agent's reply.
    assert not any(
        getattr(m, "role", None) == "assistant" and "[openai error]" in (getattr(m, "content", "") or "")
        for m in session.added
    )


@pytest.mark.asyncio
async def test_normal_reply_still_completes() -> None:
    result, run, _ = await _run(_OkProvider())
    assert result.status == "completed"
    assert run.status == "completed"
    assert result.output == "hello"


def test_llm_message_import_is_stable() -> None:
    assert LLMMessage(role="user", content="x").content == "x"

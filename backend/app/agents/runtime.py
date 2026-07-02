from __future__ import annotations

import time
import uuid
from dataclasses import dataclass, field
from datetime import UTC, datetime
from typing import Any, TypedDict

from langgraph.graph import END, StateGraph
from sqlalchemy.ext.asyncio import AsyncSession

from app.agents.base import AgentSpec
from app.core.logging import get_logger
from app.llm import LLMMessage, get_provider
from app.llm.base import LLMProvider, ToolCall
from app.models import Message, Run
from app.tools import get_tool
from app.workflows.events import Event, EventPublisher, NullEventPublisher

log = get_logger(__name__)

MAX_STEPS = 8


class GraphState(TypedDict):
    run_id: str
    messages: list[LLMMessage]
    pending_tool_calls: list[ToolCall]
    finished: bool
    step: int
    tokens_in_total: int
    tokens_out_total: int


@dataclass(slots=True)
class RunResult:
    run_id: uuid.UUID
    status: str
    output: str
    tokens_in: int = 0
    tokens_out: int = 0
    messages: list[dict[str, Any]] = field(default_factory=list)
    error: str | None = None


def _humanize_llm_error(exc: Exception, provider: str) -> str:
    """Turn a raw provider/transport exception (e.g. an httpx HTTPStatusError
    dump) into one line a user can act on. The raw exception still goes to the
    logs; only this cleaned message reaches the UI."""

    raw = str(exc).strip()
    first_line = raw.splitlines()[0].strip() if raw else ""
    clean = (first_line or exc.__class__.__name__)[:280]
    return (
        f"The agent's LLM provider ({provider}) returned an error: {clean}. "
        "Try running again, or check the agent's configuration."
    )


class AgentRuntime:
    def __init__(
        self,
        session: AsyncSession,
        provider: LLMProvider | None = None,
        publisher: EventPublisher | None = None,
    ) -> None:
        self.session = session
        # When an explicit provider is injected (tests, child runtimes) we
        # honour it. Otherwise we resolve per-agent in _build_graph using the
        # agent's llm_config so each agent in a workflow can hit a different
        # LLM provider.
        self.provider: LLMProvider | None = provider
        self.publisher: EventPublisher = publisher or NullEventPublisher()

    async def run(
        self,
        *,
        spec: AgentSpec,
        run_id: uuid.UUID,
        user_input: str,
        history: list[LLMMessage] | None = None,
        manage_run_state: bool = True,
    ) -> RunResult:
        run = await self.session.get(Run, run_id)
        if run is None:
            return RunResult(
                run_id=run_id, status="failed", output="", error="run not found"
            )

        if manage_run_state:
            run.status = "running"
            run.started_at = datetime.now(UTC)
            await self.session.flush()
            await self._emit("run.started", run_id, agent_id=str(spec.id))

        await self._persist_message(
            run_id=run_id, agent_id=spec.id, role="system", content=spec.system_prompt(),
        )
        await self._persist_message(
            run_id=run_id, agent_id=spec.id, role="user", content=user_input,
        )

        graph = self._build_graph(spec)
        # Seed the LLM context with system prompt, prior conversation (context
        # only — already persisted under their own runs), then the new message.
        initial: GraphState = {
            "run_id": str(run_id),
            "messages": [
                LLMMessage(role="system", content=spec.system_prompt()),
                *(history or []),
                LLMMessage(role="user", content=user_input),
            ],
            "pending_tool_calls": [],
            "finished": False,
            "step": 0,
            "tokens_in_total": 0,
            "tokens_out_total": 0,
        }

        final_state: GraphState
        try:
            final_state = await graph.ainvoke(initial)
        except Exception as exc:
            provider_label = self._provider_label(spec)
            # Raw exception + traceback stay in the logs; the UI gets the
            # cleaned, actionable message only.
            log.exception(
                "agent_run_failed",
                run_id=str(run_id),
                provider=provider_label,
                error=str(exc),
            )
            friendly = _humanize_llm_error(exc, provider_label)
            if manage_run_state:
                run.status = "failed"
                run.error = friendly
                run.completed_at = datetime.now(UTC)
                await self.session.flush()
                await self._emit("run.failed", run_id, error=friendly)
            return RunResult(
                run_id=run_id, status="failed", output="", error=friendly,
            )

        final_msg = next(
            (m for m in reversed(final_state["messages"]) if m.role == "assistant"),
            None,
        )
        output_content = final_msg.content if final_msg else ""

        if manage_run_state:
            run.status = "completed"
            run.output = {"content": output_content}
            run.completed_at = datetime.now(UTC)
            await self.session.flush()
            await self._emit(
                "run.completed",
                run_id,
                output=output_content,
                tokens_in=final_state["tokens_in_total"],
                tokens_out=final_state["tokens_out_total"],
            )

        return RunResult(
            run_id=run_id,
            status="completed",
            output=output_content,
            tokens_in=final_state["tokens_in_total"],
            tokens_out=final_state["tokens_out_total"],
        )

    def _provider_label(self, spec: AgentSpec) -> str:
        """Name of the provider this run resolves to — for error messages. Uses
        the injected provider's class when one is set, else the config-resolved
        provider name (no network call)."""

        if self.provider is not None:
            return getattr(self.provider, "name", type(self.provider).__name__)
        from app.llm.factory import resolve_config

        return resolve_config(spec.llm_config).provider

    def _build_graph(self, spec: AgentSpec) -> Any:
        tools_schema = [
            tool.openai_schema()
            for tool_name in spec.tools
            if (tool := get_tool(tool_name)) is not None
        ]
        # Resolve the provider once per graph build — i.e. once per run. The
        # per-agent override lives in spec.llm_config; an explicit
        # AgentRuntime(provider=...) injection wins.
        provider = self.provider or get_provider(spec.llm_config)
        llm_cfg = spec.llm_config or {}
        temperature = float(llm_cfg.get("temperature", 0.2))
        max_tokens = int(llm_cfg.get("max_tokens", 1024))

        async def think(state: GraphState) -> GraphState:
            response = await provider.complete(
                messages=state["messages"],
                tools=tools_schema or None,
                temperature=temperature,
                max_tokens=max_tokens,
            )
            new_msg = LLMMessage(
                role="assistant",
                content=response.content,
                tool_calls=list(response.tool_calls) if response.tool_calls else None,
            )
            await self._persist_message(
                run_id=uuid.UUID(state["run_id"]),
                agent_id=spec.id,
                role="assistant",
                content=response.content,
                tool_calls=[
                    {"id": tc.id, "name": tc.name, "arguments": tc.arguments}
                    for tc in response.tool_calls
                ],
                tokens_in=response.tokens_in,
                tokens_out=response.tokens_out,
                latency_ms=response.latency_ms,
            )
            return {
                "run_id": state["run_id"],
                "messages": [*state["messages"], new_msg],
                "pending_tool_calls": list(response.tool_calls),
                "finished": response.finish_reason == "stop" and not response.tool_calls,
                "step": state["step"] + 1,
                "tokens_in_total": state["tokens_in_total"] + response.tokens_in,
                "tokens_out_total": state["tokens_out_total"] + response.tokens_out,
            }

        async def call_tools(state: GraphState) -> GraphState:
            new_messages = list(state["messages"])
            for tc in state["pending_tool_calls"]:
                tool = get_tool(tc.name)
                run_uuid = uuid.UUID(state["run_id"])
                await self._emit(
                    "tool.called",
                    run_uuid,
                    tool=tc.name,
                    arguments=tc.arguments,
                    agent_id=str(spec.id),
                )
                if tool is None:
                    output = f"tool '{tc.name}' not registered"
                    ok = False
                    latency = 0
                else:
                    started = time.perf_counter()
                    result = await tool.call(agent_id=str(spec.id), **tc.arguments)
                    latency = int((time.perf_counter() - started) * 1000)
                    output = result.output if result.ok else (result.error or "tool failed")
                    ok = result.ok
                await self._persist_message(
                    run_id=run_uuid,
                    agent_id=spec.id,
                    role="tool",
                    content=output,
                    tool_call_id=tc.id,
                    latency_ms=latency,
                )
                new_messages.append(
                    LLMMessage(role="tool", content=output, tool_call_id=tc.id)
                )
                log.info(
                    "tool_executed", tool=tc.name, ok=ok, agent_id=str(spec.id),
                )
                await self._emit(
                    "tool.completed",
                    run_uuid,
                    tool=tc.name,
                    ok=ok,
                    latency_ms=latency,
                    agent_id=str(spec.id),
                )
            return {
                "run_id": state["run_id"],
                "messages": new_messages,
                "pending_tool_calls": [],
                "finished": False,
                "step": state["step"],
                "tokens_in_total": state["tokens_in_total"],
                "tokens_out_total": state["tokens_out_total"],
            }

        end_node: str = END

        def route(state: GraphState) -> str:
            if state["finished"]:
                return end_node
            if state["step"] >= MAX_STEPS:
                return end_node
            if state["pending_tool_calls"]:
                return "tools"
            return end_node

        graph_builder = StateGraph(GraphState)
        graph_builder.add_node("think", think)
        graph_builder.add_node("tools", call_tools)
        graph_builder.set_entry_point("think")
        graph_builder.add_conditional_edges("think", route, {"tools": "tools", END: END})
        graph_builder.add_edge("tools", "think")
        return graph_builder.compile()

    async def _persist_message(
        self,
        *,
        run_id: uuid.UUID,
        agent_id: uuid.UUID,
        role: str,
        content: str,
        tool_calls: list[dict[str, Any]] | None = None,
        tool_call_id: str | None = None,
        tokens_in: int = 0,
        tokens_out: int = 0,
        latency_ms: int = 0,
    ) -> None:
        msg = Message(
            run_id=run_id,
            agent_id=agent_id,
            role=role,
            content=content,
            tool_calls=tool_calls,
            tool_call_id=tool_call_id,
            tokens_in=tokens_in,
            tokens_out=tokens_out,
            latency_ms=latency_ms,
        )
        self.session.add(msg)
        await self.session.flush()
        await self._emit(
            "message.created",
            run_id,
            role=role,
            content=content,
            agent_id=str(agent_id),
            tool_calls=tool_calls,
            tool_call_id=tool_call_id,
            tokens_in=tokens_in,
            tokens_out=tokens_out,
            latency_ms=latency_ms,
        )

    async def _emit(self, event_type: str, run_id: uuid.UUID, **payload: Any) -> None:
        await self.publisher.publish(
            Event(type=event_type, run_id=str(run_id), payload=payload)
        )

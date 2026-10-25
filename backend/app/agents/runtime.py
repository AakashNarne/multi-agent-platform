from __future__ import annotations

import asyncio
import re
import time
import uuid
from dataclasses import dataclass
from datetime import UTC, datetime
from typing import Any, TypedDict

from langgraph.graph import END, StateGraph
from sqlalchemy.ext.asyncio import AsyncSession

from app.agents.base import AgentSpec
from app.core.logging import get_logger
from app.llm import LLMMessage, get_provider
from app.llm.base import LLMProvider, LLMProviderError, ToolCall
from app.llm.factory import MAX_TOKENS_CEILING
from app.memory.store import MemoryStore
from app.models import Message, Run
from app.tools import ToolResult, get_tool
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
    error: str | None = None


def _humanize_llm_error(exc: Exception, provider: str) -> str:
    """Turn a raw provider/transport exception (e.g. an httpx HTTPStatusError
    dump) into one line a user can act on. The raw exception still goes to the
    logs; only this cleaned message reaches the UI."""

    raw = str(exc).strip()
    first_line = raw.splitlines()[0].strip() if raw else ""
    clean = (first_line or exc.__class__.__name__)[:280].rstrip(".")
    return (
        f"The agent's LLM provider ({provider}) returned an error: {clean}. "
        "Try running again, or check the agent's configuration."
    )


def _humanize_provider_message(message: str, provider: str) -> str:
    """Clean an adapter's in-band error ("[openai error] openai call failed:
    Connection error.") into the same actionable wording as a raised one."""

    clean = re.sub(r"^\[[a-z]+ error\]\s*", "", message.strip()).splitlines()[0][:280].rstrip(".")
    return (
        f"The agent's LLM provider ({provider}) returned an error: {clean}. "
        "Try running again, or check the agent's configuration."
    )


# Top-level module of every exception class we consider a genuine LLM
# provider or transport failure. Anything else reaching the run's error
# handler is our own bug (a tool, the DB, a bad llm_config) and must not be
# reported to the user as a provider outage.
_PROVIDER_ERROR_MODULES = frozenset({
    "anthropic", "google", "groq", "httpcore", "httpx", "ollama", "openai",
})


def _humanize_run_error(exc: Exception, provider: str) -> str:
    """Message shown for a failed run. Provider/transport failures keep the
    actionable provider wording; everything else is reported as itself."""

    if type(exc).__module__.split(".", 1)[0] in _PROVIDER_ERROR_MODULES:
        return _humanize_llm_error(exc, provider)
    raw = str(exc).strip()
    first_line = raw.splitlines()[0].strip() if raw else ""
    clean = (first_line or exc.__class__.__name__)[:280]
    return (
        f"The agent run failed: {clean}. "
        "Check the agent's configuration, then the backend logs."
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

        msg_agent_id = None if spec.ephemeral else spec.id
        await self._persist_message(
            run_id=run_id, agent_id=msg_agent_id, role="system", content=spec.system_prompt(),
        )
        await self._persist_message(
            run_id=run_id, agent_id=msg_agent_id, role="user", content=user_input,
        )

        graph = self._build_graph(spec)
        memory_note = await self._recall(spec, user_input)
        system_messages = [LLMMessage(role="system", content=spec.system_prompt())]
        if memory_note is not None:
            system_messages.append(LLMMessage(role="system", content=memory_note))
        # Seed the LLM context with system prompt, prior conversation (context
        # only — already persisted under their own runs), then the new message.
        initial: GraphState = {
            "run_id": str(run_id),
            "messages": [
                *system_messages,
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
            friendly = (
                _humanize_provider_message(str(exc), provider_label)
                if isinstance(exc, LLMProviderError)
                else _humanize_run_error(exc, provider_label)
            )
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
            await self._remember(spec, run_id, user_input, output_content)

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
        max_tokens = min(int(llm_cfg.get("max_tokens", 4096)), MAX_TOKENS_CEILING)

        stream_fn = getattr(provider, "stream", None)

        async def think(state: GraphState) -> GraphState:
            run_uuid = uuid.UUID(state["run_id"])

            if stream_fn is not None:
                # Streaming path (currently only the openai adapter): emit
                # each content chunk as a `message.delta` event as it
                # arrives, then assemble the full LLMResponse-equivalent
                # once the trailing `final` chunk shows up.
                content_parts: list[str] = []
                tool_calls: list[ToolCall] = []
                tokens_in = tokens_out = 0
                latency_ms = 0
                finish_reason = "stop"
                async for chunk in stream_fn(
                    messages=state["messages"],
                    tools=tools_schema or None,
                    temperature=temperature,
                    max_tokens=max_tokens,
                ):
                    if chunk["type"] == "content":
                        text = chunk["text"]
                        content_parts.append(text)
                        await self._emit(
                            "message.delta", run_uuid, agent_id=str(spec.id), delta=text,
                        )
                    else:
                        tool_calls = list(chunk.get("tool_calls") or [])
                        tokens_in = int(chunk.get("tokens_in") or 0)
                        tokens_out = int(chunk.get("tokens_out") or 0)
                        latency_ms = int(chunk.get("latency_ms") or 0)
                        finish_reason = chunk.get("finish_reason") or "stop"
                        error = chunk.get("error")
                        if error and not content_parts:
                            content_parts.append(str(error))
                content = "".join(content_parts)
            else:
                response = await provider.complete(
                    messages=state["messages"],
                    tools=tools_schema or None,
                    temperature=temperature,
                    max_tokens=max_tokens,
                )
                content = response.content
                tool_calls = list(response.tool_calls)
                tokens_in = response.tokens_in
                tokens_out = response.tokens_out
                latency_ms = response.latency_ms
                finish_reason = response.finish_reason

            if finish_reason == "error":
                # In-band provider failure: fail the run instead of saving
                # the error text as the agent's reply.
                raise LLMProviderError(content or "the provider returned no detail")

            new_msg = LLMMessage(
                role="assistant",
                content=content,
                tool_calls=tool_calls if tool_calls else None,
            )
            await self._persist_message(
                run_id=run_uuid,
                agent_id=None if spec.ephemeral else spec.id,
                role="assistant",
                content=content,
                tool_calls=[
                    {"id": tc.id, "name": tc.name, "arguments": tc.arguments}
                    for tc in tool_calls
                ],
                tokens_in=tokens_in,
                tokens_out=tokens_out,
                latency_ms=latency_ms,
            )
            return {
                "run_id": state["run_id"],
                "messages": [*state["messages"], new_msg],
                "pending_tool_calls": tool_calls,
                "finished": finish_reason == "stop" and not tool_calls,
                "step": state["step"] + 1,
                "tokens_in_total": state["tokens_in_total"] + tokens_in,
                "tokens_out_total": state["tokens_out_total"] + tokens_out,
            }

        async def run_one_tool(tc: ToolCall, run_uuid: uuid.UUID) -> tuple[str, bool, int]:
            tool = get_tool(tc.name)
            await self._emit(
                "tool.called",
                run_uuid,
                tool=tc.name,
                arguments=tc.arguments,
                agent_id=str(spec.id),
            )
            if tool is None:
                return f"tool '{tc.name}' not registered", False, 0
            resolved = tool

            async def invoke() -> ToolResult:
                # `tc.arguments` is model-authored, so an unexpected key or a
                # wrong type raises TypeError here. That is a normal outcome,
                # not a crash: report it back as a failed ToolResult and let
                # the model correct itself, rather than killing the whole turn
                # (and its sibling tool calls) with an exception.
                try:
                    return await resolved.call(agent_id=str(spec.id), **tc.arguments)
                except Exception as exc:
                    log.warning(
                        "tool_call_raised",
                        tool=tc.name,
                        agent_id=str(spec.id),
                        error=str(exc),
                    )
                    return ToolResult(
                        ok=False, output="", error=f"{type(exc).__name__}: {exc}"
                    )

            started = time.perf_counter()
            result = await invoke()
            if not result.ok:
                # Transient failures (timeouts, rate limits) are common for
                # network-backed tools — one immediate retry before giving up
                # avoids surfacing a flaky failure straight to the model.
                log.info("tool_call_retry", tool=tc.name, agent_id=str(spec.id))
                result = await invoke()
            latency = int((time.perf_counter() - started) * 1000)
            output = result.output if result.ok else (result.error or "tool failed")
            return output, result.ok, latency

        async def call_tools(state: GraphState) -> GraphState:
            new_messages = list(state["messages"])
            run_uuid = uuid.UUID(state["run_id"])
            calls = state["pending_tool_calls"]
            # Tools don't share the runtime's DB session (each opens its own
            # sandboxed connection / HTTP call), so independent tool calls
            # requested in the same turn can run concurrently. Message
            # persistence below stays sequential — AsyncSession isn't safe
            # for concurrent use — but that's cheap compared to the tool
            # calls themselves.
            results = await asyncio.gather(
                *(run_one_tool(tc, run_uuid) for tc in calls),
                return_exceptions=True,
            )
            for tc, outcome in zip(calls, results, strict=True):
                if isinstance(outcome, BaseException):
                    log.exception(
                        "tool_call_failed",
                        tool=tc.name,
                        agent_id=str(spec.id),
                        error=str(outcome),
                    )
                    output, ok, latency = f"tool '{tc.name}' failed: {outcome}", False, 0
                else:
                    output, ok, latency = outcome
                await self._persist_message(
                    run_id=run_uuid,
                    agent_id=None if spec.ephemeral else spec.id,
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
        agent_id: uuid.UUID | None,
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
            agent_id=str(agent_id) if agent_id is not None else None,
            tool_calls=tool_calls,
            tool_call_id=tool_call_id,
            tokens_in=tokens_in,
            tokens_out=tokens_out,
            latency_ms=latency_ms,
        )

    async def _recall(self, spec: AgentSpec, user_input: str) -> str | None:
        """Pull the agent's most relevant long-term memories for this turn's
        input, formatted as a system note. Off by default — an agent only
        gets memory once `memory_config.enabled` is set, and never for
        ephemeral template-preview runs (no real `agents` row to key off)."""
        if spec.ephemeral or not spec.memory_config.get("enabled"):
            return None
        k = int(spec.memory_config.get("k", 5))
        try:
            hits = await MemoryStore(self.session).search(
                agent_id=spec.id, query=user_input, k=k,
            )
        except Exception as exc:
            log.warning("memory_recall_failed", agent_id=str(spec.id), error=str(exc))
            return None
        if not hits:
            return None
        bullets = "\n".join(f"- {h.content}" for h in hits)
        return f"Relevant memory from past interactions with this agent:\n{bullets}"

    async def _remember(
        self, spec: AgentSpec, run_id: uuid.UUID, user_input: str, output_content: str,
    ) -> None:
        """Store a durable fact from this exchange, if any. Same opt-in/
        ephemeral gating as `_recall`. Not a verbatim transcript dump — a
        cheap extraction call decides whether there's anything worth
        remembering (a name, preference, ongoing project, recurring detail)
        and skips storage entirely for one-off questions and small talk."""
        if spec.ephemeral or not spec.memory_config.get("enabled"):
            return
        if not output_content:
            return
        note = await self._extract_memory_note(spec, user_input, output_content)
        if note is None:
            return
        try:
            await MemoryStore(self.session).add(
                agent_id=spec.id, content=note, metadata={"run_id": str(run_id)},
            )
        except Exception as exc:
            log.warning("memory_store_failed", agent_id=str(spec.id), error=str(exc))

    async def _extract_memory_note(
        self, spec: AgentSpec, user_input: str, output_content: str,
    ) -> str | None:
        """Ask the agent's LLM whether this exchange contains anything worth
        remembering long-term. Returns a short third-person fact to store, or
        None if there's nothing durable here (the common case)."""
        provider = self.provider or get_provider(spec.llm_config)
        prompt = (
            "Below is one exchange from a conversation with an AI agent. Decide "
            "whether it contains a durable fact worth remembering for future "
            "conversations — e.g. the user's name, a stated preference, an "
            "ongoing project, or a recurring detail about them. Most exchanges "
            "(one-off questions, requests, small talk) contain nothing worth "
            "remembering.\n\n"
            "Respond with ONLY the final answer, nothing else — no explanation, "
            "no reasoning, no preamble. If there is something worth remembering, "
            "that answer is one short sentence in third person about the user "
            "(e.g. \"User's favorite language is Rust.\"). If there is nothing "
            "worth remembering, that answer is exactly: NONE\n\n"
            f"User: {user_input}\nAssistant: {output_content}"
        )
        try:
            # Generous max_tokens: on reasoning-capable models routed through
            # an OpenAI-compatible proxy, a tight budget here just truncates
            # mid-thought and leaks chain-of-thought text instead of the
            # one-line answer.
            response = await provider.complete(
                messages=[LLMMessage(role="user", content=prompt)],
                temperature=0.0,
                max_tokens=400,
            )
        except Exception as exc:
            log.warning("memory_extract_failed", agent_id=str(spec.id), error=str(exc))
            return None
        note = (response.content or "").strip()
        if not note:
            return None
        # Reasoning-capable models routed through this proxy sometimes still
        # narrate their way to the answer despite being told not to, landing
        # "NONE" as the last line rather than the whole response — check the
        # last non-empty line, not just a startswith on the full text.
        last_line = next(
            (line.strip().rstrip(".") for line in reversed(note.splitlines()) if line.strip()),
            "",
        )
        if note.upper().startswith("NONE") or last_line.upper() == "NONE":
            return None
        # Defensive cap: a clean extracted fact is one short sentence. Anything
        # much longer is more likely leaked reasoning than a real memory —
        # skip rather than pollute memory with it.
        if len(note) > 300:
            log.warning(
                "memory_extract_suspiciously_long", agent_id=str(spec.id), length=len(note),
            )
            return None
        return note

    async def _emit(self, event_type: str, run_id: uuid.UUID, **payload: Any) -> None:
        await self.publisher.publish(
            Event(type=event_type, run_id=str(run_id), payload=payload)
        )

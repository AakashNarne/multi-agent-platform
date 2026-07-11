from __future__ import annotations

import uuid
from collections import defaultdict
from dataclasses import dataclass, field
from datetime import UTC, datetime
from typing import Any

from sqlalchemy.ext.asyncio import AsyncSession

from app.agents.base import AgentSpec
from app.agents.runtime import AgentRuntime
from app.core.logging import get_logger
from app.llm.base import LLMProvider
from app.models import Agent as AgentModel
from app.models import Run
from app.workflows.base import (
    NodeSpec,
    WorkflowSpec,
    evaluate_condition,
    render_template,
    topological_order,
)
from app.workflows.events import Event, EventPublisher, NullEventPublisher
from app.workflows.scratchpad import Scratchpad

log = get_logger(__name__)


@dataclass(slots=True)
class NodeOutcome:
    node_id: str
    status: str  # 'completed' | 'failed' | 'skipped'
    output: str = ""
    error: str | None = None


@dataclass(slots=True)
class WorkflowResult:
    run_id: uuid.UUID
    status: str
    outputs: dict[str, str] = field(default_factory=dict)
    skipped: list[str] = field(default_factory=list)
    failed: list[str] = field(default_factory=list)
    error: str | None = None


class WorkflowRuntime:
    """Executes a workflow DAG. One Run row, one Scratchpad, one event channel.

    Each node runs through the existing AgentRuntime in subrun mode (so all
    Message rows live under the parent workflow Run). Conditional edges decide
    whether downstream nodes activate; if no incoming edge to a node is
    satisfied, the node is skipped.
    """

    def __init__(
        self,
        session: AsyncSession,
        provider: LLMProvider | None = None,
        publisher: EventPublisher | None = None,
    ) -> None:
        self.session = session
        self.provider = provider
        self.publisher: EventPublisher = publisher or NullEventPublisher()

    async def run(
        self,
        *,
        spec: WorkflowSpec,
        run_id: uuid.UUID,
        inputs: dict[str, Any],
    ) -> WorkflowResult:
        spec.validate()

        run = await self.session.get(Run, run_id)
        if run is None:
            return WorkflowResult(
                run_id=run_id, status="failed", error="run not found",
            )

        run.status = "running"
        run.started_at = datetime.now(UTC)
        await self.session.flush()
        await self._emit("run.started", run_id, workflow_id=str(spec.id), type="workflow")

        scratchpad = Scratchpad(run_id)
        try:
            order = topological_order(spec.nodes, spec.edges)
            node_by_id: dict[str, NodeSpec] = {n.id: n for n in spec.nodes}
            incoming: dict[str, list[tuple[str, str | None]]] = defaultdict(list)
            for e in spec.edges:
                incoming[e.target].append((e.source, e.condition))
            outcomes: dict[str, NodeOutcome] = {}

            agent_runtime = AgentRuntime(
                session=self.session,
                provider=self.provider,
                publisher=self.publisher,
            )

            for node_id in order:
                node = node_by_id[node_id]
                pad_snapshot = await scratchpad.all()
                eligible, reason = self._is_eligible(
                    node_id, incoming, outcomes, pad_snapshot, inputs,
                )
                if not eligible:
                    outcomes[node_id] = NodeOutcome(node_id=node_id, status="skipped")
                    await self._emit(
                        "workflow.node.skipped", run_id, node_id=node_id, reason=reason,
                    )
                    log.info(
                        "workflow_node_skipped",
                        run_id=str(run_id), node_id=node_id, reason=reason,
                    )
                    continue

                agent = await self.session.get(AgentModel, node.agent_id)
                if agent is None:
                    err = f"agent {node.agent_id} not found"
                    outcomes[node_id] = NodeOutcome(
                        node_id=node_id, status="failed", error=err,
                    )
                    await self._emit(
                        "workflow.node.failed", run_id, node_id=node_id, error=err,
                    )
                    continue

                rendered = render_template(
                    node.input_template, scratchpad=pad_snapshot, inputs=inputs,
                )
                # render_template returning empty is fine for the LLM stub but
                # confusing for human readers; fall back to a hint.
                if not rendered.strip():
                    rendered = "(no input)"

                await self._emit(
                    "workflow.node.started",
                    run_id,
                    node_id=node_id,
                    agent_id=str(node.agent_id),
                    input=rendered,
                )

                agent_spec = AgentSpec.from_model(agent)
                sub = await agent_runtime.run(
                    spec=agent_spec,
                    run_id=run_id,
                    user_input=rendered,
                    manage_run_state=False,
                )
                if sub.status != "completed":
                    outcomes[node_id] = NodeOutcome(
                        node_id=node_id,
                        status="failed",
                        error=sub.error or "agent run failed",
                    )
                    await self._emit(
                        "workflow.node.failed",
                        run_id,
                        node_id=node_id,
                        error=sub.error or "agent run failed",
                    )
                    continue

                await scratchpad.set(node_id, sub.output)
                outcomes[node_id] = NodeOutcome(
                    node_id=node_id, status="completed", output=sub.output,
                )
                await self._emit(
                    "workflow.node.completed",
                    run_id,
                    node_id=node_id,
                    output=sub.output,
                )

        except Exception as exc:
            log.exception("workflow_run_failed", run_id=str(run_id), error=str(exc))
            run.status = "failed"
            run.error = str(exc)
            run.completed_at = datetime.now(UTC)
            await self.session.flush()
            await self._emit("run.failed", run_id, error=str(exc))
            return WorkflowResult(run_id=run_id, status="failed", error=str(exc))

        outputs = {nid: o.output for nid, o in outcomes.items() if o.status == "completed"}
        skipped = [nid for nid, o in outcomes.items() if o.status == "skipped"]
        failed = [nid for nid, o in outcomes.items() if o.status == "failed"]

        status = "failed" if failed else "completed"
        run.status = status
        run.output = {
            "outputs": outputs,
            "skipped": skipped,
            "failed": failed,
        }
        if failed:
            first_err = next(
                (o.error for o in outcomes.values() if o.status == "failed"), None
            )
            run.error = first_err
        run.completed_at = datetime.now(UTC)
        await self.session.flush()
        await self._emit(
            "run.completed" if status == "completed" else "run.failed",
            run_id,
            outputs=outputs,
            skipped=skipped,
            failed=failed,
        )

        return WorkflowResult(
            run_id=run_id,
            status=status,
            outputs=outputs,
            skipped=skipped,
            failed=failed,
            error=run.error,
        )

    def _is_eligible(
        self,
        node_id: str,
        incoming: dict[str, list[tuple[str, str | None]]],
        outcomes: dict[str, NodeOutcome],
        scratchpad: dict[str, Any],
        inputs: dict[str, Any],
    ) -> tuple[bool, str]:
        """Whether `node_id` should run, plus a human-readable reason —
        surfaced to the UI's run drawer as a decision log ("why", not just
        "what") rather than a bare skipped/failed status."""

        in_edges = incoming.get(node_id, [])
        if not in_edges:
            return True, "entry node"
        reasons: list[str] = []
        for source, cond in in_edges:
            src = outcomes.get(source)
            if src is None or src.status != "completed":
                status = src.status if src is not None else "not yet run"
                reasons.append(f"upstream node '{source}' {status}")
                continue
            try:
                if evaluate_condition(cond, scratchpad=scratchpad, inputs=inputs):
                    label = f"condition '{cond}'" if cond else "no condition"
                    return True, f"{label} on edge from '{source}' evaluated true"
            except ValueError as exc:
                log.warning(
                    "bad_edge_condition", source=source, target=node_id, error=str(exc),
                )
                reasons.append(f"edge from '{source}' has an invalid condition: {exc}")
                continue
            reasons.append(f"condition '{cond}' on edge from '{source}' evaluated false")
        return False, "; ".join(reasons) if reasons else "no eligible incoming edge"

    async def _emit(self, event_type: str, run_id: uuid.UUID, **payload: Any) -> None:
        await self.publisher.publish(
            Event(type=event_type, run_id=str(run_id), payload=payload)
        )

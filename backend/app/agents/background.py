from __future__ import annotations

import asyncio
import contextlib
import uuid
from datetime import UTC, datetime

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.agents.base import AgentSpec
from app.agents.runtime import AgentRuntime
from app.core.db import SessionLocal
from app.core.errors import AppError
from app.core.logging import get_logger
from app.llm.base import LLMMessage
from app.models import Run
from app.workflows.events import Event, RedisEventPublisher

log = get_logger(__name__)

# Holds references to fire-and-forget background runs so the event loop does
# not GC the task before it finishes. Discarded on task completion. Shared by
# both /agents/{id}/run and /agent-templates/{id}/try - same execution shape,
# just a different AgentSpec construction upstream.
_background_tasks: set[asyncio.Task[None]] = set()

# run_id -> its in-flight task, so /runs/{run_id}/cancel can find and cancel
# it. Only tracks runs currently executing in *this* process.
_running_by_run_id: dict[uuid.UUID, asyncio.Task[None]] = {}


async def launch_agent_run(
    session: AsyncSession,
    *,
    spec: AgentSpec,
    user_input: str,
    history: list[LLMMessage],
    busy_detail: str = "this agent already has a run in progress",
) -> Run:
    """Shared launch sequence behind POST /agents/{id}/run and
    POST /agent-templates/{id}/try: reject if the target already has a run
    in flight, create the pending Run row, kick off background execution,
    and return the row so the route can answer immediately. `spec.id` is the
    run's target_id (the agent's id, or the template's deterministic UUID)."""
    in_flight = await session.scalar(
        select(Run).where(
            Run.type == "agent",
            Run.target_id == spec.id,
            Run.status.in_(("pending", "running")),
        )
    )
    if in_flight is not None:
        raise AppError(code="agent_busy", detail=busy_detail, status_code=409)

    run = Run(
        type="agent",
        target_id=spec.id,
        status="pending",
        trigger_type="manual",
        input={"text": user_input},
        created_at=datetime.now(UTC),
    )
    session.add(run)
    await session.commit()
    await session.refresh(run)

    spawn_agent_run(spec=spec, run_id=run.id, user_input=user_input, history=history)
    return run


def spawn_agent_run(
    *, spec: AgentSpec, run_id: uuid.UUID, user_input: str, history: list[LLMMessage],
) -> None:
    task = asyncio.create_task(
        _execute_agent_run_in_background(
            spec=spec, run_id=run_id, user_input=user_input, history=history,
        )
    )
    _background_tasks.add(task)
    _running_by_run_id[run_id] = task

    def _cleanup(t: asyncio.Task[None]) -> None:
        _background_tasks.discard(t)
        if _running_by_run_id.get(run_id) is t:
            _running_by_run_id.pop(run_id, None)

    task.add_done_callback(_cleanup)


def cancel_agent_run(run_id: uuid.UUID) -> bool:
    """Cancel a run's in-flight task. Returns False if it isn't running in
    this process (already finished, or never started here)."""
    task = _running_by_run_id.get(run_id)
    if task is None or task.done():
        return False
    task.cancel()
    return True


async def _execute_agent_run_in_background(
    *, spec: AgentSpec, run_id: uuid.UUID, user_input: str, history: list[LLMMessage],
) -> None:
    async with SessionLocal() as bg_session:
        try:
            runtime = AgentRuntime(session=bg_session, publisher=RedisEventPublisher())
            await runtime.run(
                spec=spec, run_id=run_id, user_input=user_input, history=history,
            )
            await bg_session.commit()
        except asyncio.CancelledError:
            log.info("agent_run_cancelled", run_id=str(run_id))
            with contextlib.suppress(Exception):
                await bg_session.rollback()
            # Use a fresh session/transaction for the status update - the one
            # above may be left mid-operation by the cancellation.
            with contextlib.suppress(Exception):
                async with SessionLocal() as cancel_session:
                    run = await cancel_session.get(Run, run_id)
                    if run is not None and run.status not in (
                        "completed", "failed", "cancelled",
                    ):
                        run.status = "cancelled"
                        run.completed_at = datetime.now(UTC)
                        await cancel_session.commit()
            with contextlib.suppress(Exception):
                await RedisEventPublisher().publish(
                    Event(type="run.cancelled", run_id=str(run_id), payload={})
                )
            raise
        except Exception as exc:
            log.exception(
                "background_agent_run_failed", run_id=str(run_id), error=str(exc),
            )
            with contextlib.suppress(Exception):
                await bg_session.rollback()
            # AgentRuntime marks its own graph failures, but an exception
            # outside that scope (session commit, publisher setup) would
            # otherwise strand the row in pending/running — which reads as a
            # live run forever and trips the one-run-per-agent guard on every
            # later request. Fresh session for the same reason as the cancel
            # path above.
            with contextlib.suppress(Exception):
                async with SessionLocal() as fail_session:
                    run = await fail_session.get(Run, run_id)
                    if run is not None and run.status not in (
                        "completed", "failed", "cancelled",
                    ):
                        run.status = "failed"
                        run.error = str(exc)
                        run.completed_at = datetime.now(UTC)
                        await fail_session.commit()
            with contextlib.suppress(Exception):
                await RedisEventPublisher().publish(
                    Event(
                        type="run.failed",
                        run_id=str(run_id),
                        payload={"error": str(exc)},
                    )
                )

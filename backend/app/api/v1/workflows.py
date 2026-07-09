from __future__ import annotations

import asyncio
import contextlib
import json
import uuid
from collections.abc import AsyncGenerator
from datetime import UTC, datetime
from typing import Any, cast

from fastapi import APIRouter, WebSocket, WebSocketDisconnect, status
from sqlalchemy import select

from app.api.deps import SessionDep
from app.core.db import SessionLocal
from app.core.errors import AppError
from app.core.logging import get_logger
from app.models import Message, Run, Workflow
from app.schemas.run import MessageRead, RunRead
from app.schemas.workflow import (
    WorkflowCreate,
    WorkflowNodeIn,
    WorkflowRead,
    WorkflowRunRequest,
    WorkflowRunResponse,
    WorkflowUpdate,
)
from app.workflows.base import WorkflowSpec
from app.workflows.events import RedisEventPublisher, subscribe
from app.workflows.runtime import WorkflowRuntime

log = get_logger(__name__)
router = APIRouter(prefix="/workflows", tags=["workflows"])
ws_router = APIRouter(tags=["streaming"])

# Holds references to fire-and-forget background runs so the event loop does
# not GC the task before it finishes (RUF006). Discarded on task completion.
_background_tasks: set[asyncio.Task[None]] = set()


def _node_dict(n: WorkflowNodeIn) -> dict[str, Any]:
    return {
        "id": n.id,
        "agent_id": str(n.agent_id),
        "input": n.input,
        "position": {"x": n.position.x, "y": n.position.y} if n.position else None,
    }


@router.post("", response_model=WorkflowRead, status_code=status.HTTP_201_CREATED)
async def create_workflow(payload: WorkflowCreate, session: SessionDep) -> WorkflowRead:
    definition = {
        "nodes": [_node_dict(n) for n in payload.nodes],
        "edges": [
            {"source": e.source, "target": e.target, "condition": e.condition}
            for e in payload.edges
        ],
    }
    wf = Workflow(
        name=payload.name,
        description=payload.description,
        definition=definition,
    )
    session.add(wf)
    await session.flush()
    # Validate the spec round-trip before committing — surfaces bad node refs
    # / cycles / malformed conditions immediately on create.
    try:
        WorkflowSpec.from_model(wf).validate()
    except ValueError as exc:
        await session.rollback()
        raise AppError(
            code="invalid_workflow", detail=str(exc), status_code=400,
        ) from exc
    await session.commit()
    await session.refresh(wf)
    return WorkflowRead.model_validate(wf)


@router.get("", response_model=list[WorkflowRead])
async def list_workflows(session: SessionDep) -> list[WorkflowRead]:
    stmt = select(Workflow).order_by(Workflow.created_at.desc())
    result = await session.execute(stmt)
    return [WorkflowRead.model_validate(w) for w in result.scalars()]


@router.get("/{workflow_id}", response_model=WorkflowRead)
async def get_workflow(workflow_id: uuid.UUID, session: SessionDep) -> WorkflowRead:
    wf = await session.get(Workflow, workflow_id)
    if wf is None:
        raise AppError(code="workflow_not_found", detail="workflow not found", status_code=404)
    return WorkflowRead.model_validate(wf)


@router.patch("/{workflow_id}", response_model=WorkflowRead)
async def update_workflow(
    workflow_id: uuid.UUID,
    payload: WorkflowUpdate,
    session: SessionDep,
) -> WorkflowRead:
    """Partial update for the visual builder. The graph may be inconsistent
    mid-edit (no nodes, dangling edges); validation runs at run-time, not save.
    """

    wf = await session.get(Workflow, workflow_id)
    if wf is None:
        raise AppError(code="workflow_not_found", detail="workflow not found", status_code=404)

    if payload.name is not None:
        wf.name = payload.name
    if payload.description is not None:
        wf.description = payload.description
    if payload.nodes is not None or payload.edges is not None:
        existing = wf.definition or {}
        nodes_in = payload.nodes if payload.nodes is not None else None
        edges_in = payload.edges if payload.edges is not None else None
        wf.definition = {
            "nodes": [_node_dict(n) for n in nodes_in]
            if nodes_in is not None
            else (existing.get("nodes") or []),
            "edges": [
                {"source": e.source, "target": e.target, "condition": e.condition}
                for e in edges_in
            ]
            if edges_in is not None
            else (existing.get("edges") or []),
        }
    await session.commit()
    await session.refresh(wf)
    return WorkflowRead.model_validate(wf)


@router.delete("/{workflow_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_workflow(workflow_id: uuid.UUID, session: SessionDep) -> None:
    """Delete a workflow. Past runs / messages remain (no FK cascade), and
    any triggers pointing at this workflow are cascade-deleted by the FK on
    `triggers.workflow_id`."""

    wf = await session.get(Workflow, workflow_id)
    if wf is None:
        raise AppError(code="workflow_not_found", detail="workflow not found", status_code=404)
    await session.delete(wf)
    await session.commit()
    # Triggers were cascaded — the scheduler must drop their cron jobs.
    from app.scheduler import scheduler_service

    await scheduler_service.reload()


@router.post("/{workflow_id}/run", response_model=WorkflowRunResponse)
async def run_workflow(
    workflow_id: uuid.UUID,
    payload: WorkflowRunRequest,
    session: SessionDep,
) -> WorkflowRunResponse:
    """Create the run row, return its id immediately, execute in the background.

    The synchronous response carries `status="pending"` and the assigned
    run_id; callers subscribe to ``GET /api/v1/runs/{run_id}/events`` (WS) to
    observe progress. This is what makes Phase 4 streaming meaningful — if the
    HTTP call blocked until completion, by the time you connected the WS the
    run would already be terminal.
    """

    wf = await session.get(Workflow, workflow_id)
    if wf is None:
        raise AppError(code="workflow_not_found", detail="workflow not found", status_code=404)

    try:
        spec = WorkflowSpec.from_model(wf)
        spec.validate()
    except ValueError as exc:
        raise AppError(
            code="invalid_workflow", detail=str(exc), status_code=400,
        ) from exc

    run = Run(
        type="workflow",
        target_id=workflow_id,
        status="pending",
        trigger_type="manual",
        input=payload.inputs,
        created_at=datetime.now(UTC),
    )
    session.add(run)
    await session.commit()
    await session.refresh(run)

    # Fire-and-forget. The task owns its own session; do not await it. Keep a
    # strong reference in _background_tasks so the loop doesn't GC it mid-flight.
    task = asyncio.create_task(
        _execute_workflow_in_background(
            spec=spec, run_id=run.id, inputs=payload.inputs,
        )
    )
    _background_tasks.add(task)
    task.add_done_callback(_background_tasks.discard)

    return WorkflowRunResponse(
        run_id=run.id,
        status=run.status,
        outputs={},
        skipped=[],
        failed=[],
        error=None,
    )


async def _execute_workflow_in_background(
    *,
    spec: WorkflowSpec,
    run_id: uuid.UUID,
    inputs: dict[str, object],
) -> None:
    async with SessionLocal() as bg_session:
        try:
            runtime = WorkflowRuntime(
                session=bg_session, publisher=RedisEventPublisher(),
            )
            await runtime.run(spec=spec, run_id=run_id, inputs=inputs)
            await bg_session.commit()
        except Exception as exc:
            log.exception(
                "background_workflow_failed", run_id=str(run_id), error=str(exc),
            )
            with contextlib.suppress(Exception):
                await bg_session.rollback()


@ws_router.websocket("/runs/{run_id}/events")
async def stream_run_events(websocket: WebSocket, run_id: uuid.UUID) -> None:
    await websocket.accept()
    try:
        # Replay snapshot + persisted messages from the DB on a short-lived session.
        async with SessionLocal() as session:
            run = await session.get(Run, run_id)
            if run is None:
                await websocket.send_json(
                    {"type": "error", "payload": {"code": "run_not_found"}}
                )
                await websocket.close()
                return
            await websocket.send_json(
                {
                    "type": "run.snapshot",
                    "run_id": str(run_id),
                    "payload": RunRead.model_validate(run).model_dump(mode="json"),
                }
            )
            stmt = (
                select(Message)
                .where(Message.run_id == run_id)
                .order_by(Message.created_at.asc())
            )
            result = await session.execute(stmt)
            for m in result.scalars():
                await websocket.send_json(
                    {
                        "type": "message.replay",
                        "run_id": str(run_id),
                        "payload": MessageRead.model_validate(m).model_dump(mode="json"),
                    }
                )

        # If the run is already terminal, no point in subscribing.
        if run.status in ("completed", "failed", "cancelled"):
            await websocket.send_json(
                {"type": "run.terminal", "run_id": str(run_id), "payload": {"status": run.status}}
            )
            await websocket.close()
            return

        # Live tail.
        recv_task = asyncio.create_task(_drain_client(websocket))
        try:
            async with contextlib.aclosing(
                cast(AsyncGenerator[str, None], subscribe(run_id))
            ) as stream:
                async for raw in stream:
                    if recv_task.done():
                        break
                    try:
                        payload = json.loads(raw)
                    except json.JSONDecodeError:
                        continue
                    await websocket.send_json(payload)
                    if payload.get("type") in ("run.completed", "run.failed", "run.cancelled"):
                        break
        finally:
            recv_task.cancel()
            with contextlib.suppress(asyncio.CancelledError):
                await recv_task
    except WebSocketDisconnect:
        return
    except Exception as exc:
        log.warning("ws_stream_error", run_id=str(run_id), error=str(exc))
    finally:
        with contextlib.suppress(RuntimeError):
            await websocket.close()


async def _drain_client(websocket: WebSocket) -> None:
    """Pull (and discard) client messages so we notice disconnects promptly."""
    try:
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        return

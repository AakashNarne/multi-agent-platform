from __future__ import annotations

import asyncio
import secrets
import uuid
from datetime import UTC, datetime
from typing import Any

from fastapi import APIRouter, Request, status
from sqlalchemy import select

from app.api.deps import SessionDep
from app.core.db import SessionLocal
from app.core.errors import AppError
from app.core.logging import get_logger
from app.models import Run, Trigger, Workflow
from app.scheduler import scheduler_service
from app.schemas.trigger import (
    SchedulerStatus,
    TriggerCreate,
    TriggerFireResponse,
    TriggerRead,
    TriggerUpdate,
)
from app.workflows.base import WorkflowSpec
from app.workflows.events import RedisEventPublisher
from app.workflows.runtime import WorkflowRuntime

log = get_logger(__name__)

router = APIRouter(prefix="/triggers", tags=["triggers"])
scheduler_router = APIRouter(prefix="/scheduler", tags=["scheduler"])

_background_tasks: set[asyncio.Task[None]] = set()


def _spawn_workflow_run(spec: WorkflowSpec, run_id: uuid.UUID, inputs: dict[str, Any]) -> None:
    task = asyncio.create_task(_execute(spec=spec, run_id=run_id, inputs=inputs))
    _background_tasks.add(task)
    task.add_done_callback(_background_tasks.discard)


async def _execute(*, spec: WorkflowSpec, run_id: uuid.UUID, inputs: dict[str, Any]) -> None:
    async with SessionLocal() as bg_session:
        try:
            runtime = WorkflowRuntime(session=bg_session, publisher=RedisEventPublisher())
            await runtime.run(spec=spec, run_id=run_id, inputs=inputs)
            await bg_session.commit()
        except Exception as exc:
            log.exception(
                "trigger_run_failed", run_id=str(run_id), error=str(exc),
            )


@router.post("", response_model=TriggerRead, status_code=status.HTTP_201_CREATED)
async def create_trigger(payload: TriggerCreate, session: SessionDep) -> TriggerRead:
    wf = await session.get(Workflow, payload.workflow_id)
    if wf is None:
        raise AppError(code="workflow_not_found", detail="workflow not found", status_code=404)

    # Validate the workflow spec up-front — no point scheduling a broken graph.
    try:
        WorkflowSpec.from_model(wf).validate()
    except ValueError as exc:
        raise AppError(code="invalid_workflow", detail=str(exc), status_code=400) from exc

    token: str | None = None
    if payload.type == "webhook":
        token = "whk_" + secrets.token_urlsafe(24)

    trig = Trigger(
        workflow_id=payload.workflow_id,
        name=payload.name,
        type=payload.type,
        enabled=payload.enabled,
        webhook_token=token,
        config=dict(payload.config),
    )
    session.add(trig)
    await session.commit()
    await session.refresh(trig)
    if payload.type == "cron" and payload.enabled:
        await scheduler_service.reload()
    return TriggerRead.model_validate(trig)


@router.get("", response_model=list[TriggerRead])
async def list_triggers(session: SessionDep) -> list[TriggerRead]:
    stmt = select(Trigger).order_by(Trigger.created_at.desc())
    result = await session.execute(stmt)
    return [TriggerRead.model_validate(t) for t in result.scalars()]


@router.get("/{trigger_id}", response_model=TriggerRead)
async def get_trigger(trigger_id: uuid.UUID, session: SessionDep) -> TriggerRead:
    trig = await session.get(Trigger, trigger_id)
    if trig is None:
        raise AppError(code="trigger_not_found", detail="trigger not found", status_code=404)
    return TriggerRead.model_validate(trig)


@router.patch("/{trigger_id}", response_model=TriggerRead)
async def update_trigger(
    trigger_id: uuid.UUID, payload: TriggerUpdate, session: SessionDep,
) -> TriggerRead:
    trig = await session.get(Trigger, trigger_id)
    if trig is None:
        raise AppError(code="trigger_not_found", detail="trigger not found", status_code=404)
    if payload.name is not None:
        trig.name = payload.name
    if payload.enabled is not None:
        trig.enabled = payload.enabled
    if payload.config is not None:
        # Webhook tokens are server-managed and never overwritten via the API.
        new_config = dict(payload.config)
        new_config.pop("webhook_token", None)
        trig.config = new_config
    await session.commit()
    await session.refresh(trig)
    if trig.type == "cron":
        await scheduler_service.reload()
    return TriggerRead.model_validate(trig)


@router.delete("/{trigger_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_trigger(trigger_id: uuid.UUID, session: SessionDep) -> None:
    trig = await session.get(Trigger, trigger_id)
    if trig is None:
        raise AppError(code="trigger_not_found", detail="trigger not found", status_code=404)
    was_cron = trig.type == "cron"
    await session.delete(trig)
    await session.commit()
    if was_cron:
        await scheduler_service.reload()


@router.post("/{trigger_id}/fire", response_model=TriggerFireResponse)
async def fire_trigger(
    trigger_id: uuid.UUID, session: SessionDep,
) -> TriggerFireResponse:
    """Manual-fire a trigger from the dashboard, regardless of cron / webhook."""

    trig = await session.get(Trigger, trigger_id)
    if trig is None:
        raise AppError(code="trigger_not_found", detail="trigger not found", status_code=404)
    if not trig.enabled:
        raise AppError(code="trigger_disabled", detail="trigger is disabled", status_code=400)

    return await _fire_workflow(
        session=session,
        workflow_id=trig.workflow_id,
        trigger_record=trig,
        trigger_type=trig.type,
        inputs=dict(trig.config.get("inputs") or {}),
    )


@router.post(
    "/webhook/{token}",
    response_model=TriggerFireResponse,
    status_code=status.HTTP_202_ACCEPTED,
)
async def webhook_fire(
    token: str, request: Request, session: SessionDep,
) -> TriggerFireResponse:
    """Public-ish endpoint. Token in the URL is the only auth — generate carefully."""

    stmt = select(Trigger).where(Trigger.webhook_token == token)
    result = await session.execute(stmt)
    trig = result.scalar_one_or_none()
    if trig is None:
        raise AppError(code="trigger_not_found", detail="trigger not found", status_code=404)
    if not trig.enabled:
        raise AppError(code="trigger_disabled", detail="trigger is disabled", status_code=400)

    # Body merges into static inputs; request body wins on conflict.
    body: dict[str, Any] = {}
    if request.headers.get("content-type", "").startswith("application/json"):
        try:
            parsed = await request.json()
            if isinstance(parsed, dict):
                body = parsed
        except Exception:
            body = {}
    inputs = dict(trig.config.get("inputs") or {})
    inputs.update(body)

    return await _fire_workflow(
        session=session,
        workflow_id=trig.workflow_id,
        trigger_record=trig,
        trigger_type="webhook",
        inputs=inputs,
    )


async def _fire_workflow(
    *,
    session: SessionDep,
    workflow_id: uuid.UUID,
    trigger_record: Trigger,
    trigger_type: str,
    inputs: dict[str, Any],
) -> TriggerFireResponse:
    wf = await session.get(Workflow, workflow_id)
    if wf is None:
        raise AppError(code="workflow_not_found", detail="workflow not found", status_code=404)
    try:
        spec = WorkflowSpec.from_model(wf)
        spec.validate()
    except ValueError as exc:
        raise AppError(code="invalid_workflow", detail=str(exc), status_code=400) from exc

    run = Run(
        type="workflow",
        target_id=workflow_id,
        status="pending",
        trigger_type=trigger_type,
        input=inputs,
        created_at=datetime.now(UTC),
    )
    session.add(run)
    trigger_record.last_fired_at = datetime.now(UTC)
    await session.commit()
    await session.refresh(run)

    _spawn_workflow_run(spec=spec, run_id=run.id, inputs=inputs)

    return TriggerFireResponse(run_id=run.id, status=run.status)


@scheduler_router.get("/status", response_model=SchedulerStatus)
async def scheduler_status() -> SchedulerStatus:
    return SchedulerStatus(
        running=scheduler_service.running,
        jobs=scheduler_service.jobs_snapshot(),
    )


@scheduler_router.post("/reload", response_model=SchedulerStatus)
async def scheduler_reload() -> SchedulerStatus:
    await scheduler_service.reload()
    return SchedulerStatus(
        running=scheduler_service.running,
        jobs=scheduler_service.jobs_snapshot(),
    )

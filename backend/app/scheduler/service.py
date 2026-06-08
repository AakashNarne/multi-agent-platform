from __future__ import annotations

import asyncio
import contextlib
import uuid
from datetime import UTC, datetime
from typing import Any

from apscheduler.schedulers.asyncio import AsyncIOScheduler
from apscheduler.triggers.cron import CronTrigger
from sqlalchemy import select

from app.core.db import SessionLocal
from app.core.logging import get_logger
from app.models import Run, Trigger, Workflow
from app.workflows.base import WorkflowSpec
from app.workflows.events import RedisEventPublisher
from app.workflows.runtime import WorkflowRuntime

log = get_logger(__name__)


class SchedulerService:
    """Owns a single AsyncIOScheduler instance and the set of jobs registered
    on it. Every cron Trigger in the DB with enabled=True maps to one job.

    On lifespan startup the app calls ``start()``; the service loads all
    enabled cron triggers and registers them. Trigger CRUD calls ``reload()``
    which rebuilds the job set from the DB without restarting the scheduler.
    """

    def __init__(self) -> None:
        self._scheduler = AsyncIOScheduler(timezone="UTC")
        self._running = False
        self._lock = asyncio.Lock()
        # Track background workflow tasks so the loop doesn't GC them.
        self._background: set[asyncio.Task[None]] = set()

    @property
    def running(self) -> bool:
        return self._running

    async def start(self) -> None:
        async with self._lock:
            if self._running:
                return
            self._scheduler.start()
            self._running = True
        await self.reload()
        log.info("scheduler_started")

    async def shutdown(self) -> None:
        async with self._lock:
            if not self._running:
                return
            self._scheduler.shutdown(wait=False)
            self._running = False
        # Cancel any in-flight workflow tasks. Don't wait for them — shutdown
        # must be fast; tasks own their own DB sessions and will roll back.
        for t in list(self._background):
            t.cancel()
        log.info("scheduler_stopped")

    async def reload(self) -> None:
        """Rebuild the scheduler's job set from the database. Safe to call
        repeatedly; idempotent."""
        if not self._running:
            return
        async with SessionLocal() as session:
            stmt = select(Trigger).where(
                Trigger.type == "cron", Trigger.enabled.is_(True),
            )
            result = await session.execute(stmt)
            cron_triggers = list(result.scalars())

        # Remove jobs no longer present or whose config changed; the simplest
        # correct approach is to drop all and re-add. Cheap for our sizes.
        for job in list(self._scheduler.get_jobs()):
            job.remove()

        loaded = 0
        for trig in cron_triggers:
            try:
                self._add_cron_job(trig)
                loaded += 1
            except Exception as exc:
                log.warning(
                    "scheduler_skip_trigger",
                    trigger_id=str(trig.id),
                    error=str(exc),
                )
        log.info("scheduler_reloaded", loaded=loaded)

    def _add_cron_job(self, trig: Trigger) -> None:
        config = trig.config or {}
        expression = config.get("expression")
        if not isinstance(expression, str) or not expression.strip():
            raise ValueError("cron trigger missing 'expression'")
        timezone = config.get("timezone") or "UTC"
        cron = CronTrigger.from_crontab(expression, timezone=timezone)
        self._scheduler.add_job(
            self._fire,
            trigger=cron,
            id=str(trig.id),
            kwargs={"trigger_id": str(trig.id)},
            replace_existing=True,
            misfire_grace_time=60,
            coalesce=True,
            max_instances=1,
        )

    async def _fire(self, *, trigger_id: str) -> None:
        """APScheduler job target. Spawns the workflow run as a background task
        so a long workflow doesn't block the scheduler's executor."""

        task = asyncio.create_task(self._run_trigger(trigger_id))
        self._background.add(task)
        task.add_done_callback(self._background.discard)

    async def _run_trigger(self, trigger_id: str) -> None:
        tid = uuid.UUID(trigger_id)
        async with SessionLocal() as session:
            trig = await session.get(Trigger, tid)
            if trig is None or not trig.enabled or trig.type != "cron":
                log.info("scheduler_trigger_gone", trigger_id=trigger_id)
                return

            wf = await session.get(Workflow, trig.workflow_id)
            if wf is None:
                log.warning(
                    "scheduler_workflow_missing",
                    trigger_id=trigger_id,
                    workflow_id=str(trig.workflow_id),
                )
                return

            try:
                spec = WorkflowSpec.from_model(wf)
                spec.validate()
            except ValueError as exc:
                log.warning(
                    "scheduler_invalid_workflow",
                    trigger_id=trigger_id,
                    workflow_id=str(trig.workflow_id),
                    error=str(exc),
                )
                return

            inputs = dict(trig.config.get("inputs") or {})
            run = Run(
                type="workflow",
                target_id=trig.workflow_id,
                status="pending",
                trigger_type="cron",
                input=inputs,
                created_at=datetime.now(UTC),
            )
            session.add(run)
            await session.flush()
            run_id = run.id
            trig.last_fired_at = datetime.now(UTC)
            await session.commit()

        # Fresh session for the actual run.
        async with SessionLocal() as bg_session:
            try:
                runtime = WorkflowRuntime(
                    session=bg_session, publisher=RedisEventPublisher(),
                )
                await runtime.run(spec=spec, run_id=run_id, inputs=inputs)
                await bg_session.commit()
            except Exception as exc:
                log.exception(
                    "scheduler_run_failed",
                    trigger_id=trigger_id,
                    run_id=str(run_id),
                    error=str(exc),
                )
                with contextlib.suppress(Exception):
                    await bg_session.rollback()

    def jobs_snapshot(self) -> list[dict[str, Any]]:
        """Diagnostic helper used by /api/v1/scheduler/status."""
        snap: list[dict[str, Any]] = []
        for j in self._scheduler.get_jobs():
            snap.append(
                {
                    "id": j.id,
                    "next_run_time": j.next_run_time.isoformat() if j.next_run_time else None,
                    "trigger": str(j.trigger),
                }
            )
        return snap


# Singleton. The app's lifespan handler starts and shuts it down.
scheduler_service = SchedulerService()

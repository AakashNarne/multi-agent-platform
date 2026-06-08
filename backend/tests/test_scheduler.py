from __future__ import annotations

import uuid

import pytest

from app.models import Trigger
from app.scheduler.service import SchedulerService


def _trigger(*, expression: str, timezone: str = "UTC") -> Trigger:
    t = Trigger()
    t.id = uuid.uuid4()
    t.workflow_id = uuid.uuid4()
    t.name = "test"
    t.type = "cron"
    t.enabled = True
    t.config = {"expression": expression, "timezone": timezone}
    return t


async def test_scheduler_add_cron_job_registers_with_apscheduler() -> None:
    svc = SchedulerService()
    svc._scheduler.start(paused=True)
    try:
        trig = _trigger(expression="*/5 * * * *")
        svc._add_cron_job(trig)
        jobs = svc._scheduler.get_jobs()
        assert len(jobs) == 1
        assert jobs[0].id == str(trig.id)
    finally:
        svc._scheduler.shutdown(wait=False)


async def test_scheduler_rejects_missing_cron_expression() -> None:
    svc = SchedulerService()
    svc._scheduler.start(paused=True)
    try:
        trig = Trigger()
        trig.id = uuid.uuid4()
        trig.workflow_id = uuid.uuid4()
        trig.name = "bad"
        trig.type = "cron"
        trig.enabled = True
        trig.config = {}  # no expression
        with pytest.raises(ValueError, match="expression"):
            svc._add_cron_job(trig)
    finally:
        svc._scheduler.shutdown(wait=False)


async def test_scheduler_rejects_invalid_cron_expression() -> None:
    svc = SchedulerService()
    svc._scheduler.start(paused=True)
    try:
        trig = _trigger(expression="not a cron expression at all")
        with pytest.raises(ValueError):
            svc._add_cron_job(trig)
    finally:
        svc._scheduler.shutdown(wait=False)


async def test_scheduler_replace_existing_keeps_one_job_per_trigger() -> None:
    svc = SchedulerService()
    svc._scheduler.start(paused=True)
    try:
        trig = _trigger(expression="0 9 * * *")
        svc._add_cron_job(trig)
        # Same trigger id again with a different expression — must replace, not duplicate.
        trig.config = {"expression": "0 10 * * *", "timezone": "UTC"}
        svc._add_cron_job(trig)
        jobs = svc._scheduler.get_jobs()
        assert len(jobs) == 1
        assert jobs[0].id == str(trig.id)
    finally:
        svc._scheduler.shutdown(wait=False)


async def test_scheduler_jobs_snapshot_shape() -> None:
    svc = SchedulerService()
    svc._scheduler.start(paused=True)
    try:
        svc._add_cron_job(_trigger(expression="*/15 * * * *"))
        snap = svc.jobs_snapshot()
        assert len(snap) == 1
        entry = snap[0]
        assert set(entry.keys()) == {"id", "next_run_time", "trigger"}
        assert isinstance(entry["trigger"], str)
    finally:
        svc._scheduler.shutdown(wait=False)

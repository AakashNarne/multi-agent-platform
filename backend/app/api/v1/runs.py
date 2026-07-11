from __future__ import annotations

import uuid
from datetime import UTC, datetime, timedelta
from typing import Any, Literal

from fastapi import APIRouter, Query, status
from sqlalchemy import func, select

from app.agents.background import cancel_agent_run
from app.api.deps import SessionDep
from app.core.errors import AppError
from app.models import Message, Run
from app.monitoring import RunStats, aggregate_runs
from app.monitoring.stats import BucketSize, RunSample
from app.schemas.run import MessageRead, RunRead, RunWithMessages

router = APIRouter(prefix="/runs", tags=["runs"])


@router.get("", response_model=list[RunRead])
async def list_runs(
    session: SessionDep,
    run_type: Literal["agent", "workflow"] | None = Query(default=None, alias="type"),
    target_id: uuid.UUID | None = Query(default=None),
    status: Literal["pending", "running", "completed", "failed", "cancelled"]
    | None = Query(default=None),
    since: datetime | None = Query(default=None),
    limit: int = Query(default=50, ge=1, le=200),
) -> list[RunRead]:
    stmt = select(Run).order_by(Run.created_at.desc()).limit(limit)
    if run_type is not None:
        stmt = stmt.where(Run.type == run_type)
    if target_id is not None:
        stmt = stmt.where(Run.target_id == target_id)
    if status is not None:
        stmt = stmt.where(Run.status == status)
    if since is not None:
        stmt = stmt.where(Run.created_at >= since)
    result = await session.execute(stmt)
    return [RunRead.model_validate(r) for r in result.scalars()]


@router.get("/stats", response_model=RunStats)
async def runs_stats(
    session: SessionDep,
    bucket: BucketSize = Query(default="hour"),
    hours: int = Query(default=24, ge=1, le=24 * 30),
) -> RunStats:
    """Aggregate run stats over the last N hours, bucketed by hour or day.

    Pulls only the four columns aggregate_runs needs (`created_at`,
    `completed_at`, `status`) plus a join-less sum of per-run tokens from the
    `messages` table — avoids round-tripping every column for every run when
    only the dashboard cares about totals.
    """

    until = datetime.now(UTC)
    since = until - timedelta(hours=hours)

    # Per-run token totals from messages, joined back to runs in one query.
    tokens_subq = (
        select(
            Message.run_id.label("run_id"),
            func.coalesce(func.sum(Message.tokens_in), 0).label("tokens_in"),
            func.coalesce(func.sum(Message.tokens_out), 0).label("tokens_out"),
        )
        .group_by(Message.run_id)
        .subquery()
    )

    stmt = (
        select(
            Run.created_at,
            Run.completed_at,
            Run.status,
            func.coalesce(tokens_subq.c.tokens_in, 0).label("tokens_in"),
            func.coalesce(tokens_subq.c.tokens_out, 0).label("tokens_out"),
        )
        .outerjoin(tokens_subq, tokens_subq.c.run_id == Run.id)
        .where(Run.created_at >= since)
    )
    result = await session.execute(stmt)

    samples: list[RunSample] = []
    for created_at, completed_at, run_status, tokens_in, tokens_out in result.all():
        samples.append(
            RunSample(
                created_at=created_at,
                completed_at=completed_at,
                status=run_status,
                tokens_in=int(tokens_in),
                tokens_out=int(tokens_out),
            )
        )

    return aggregate_runs(samples, bucket_size=bucket, since=since, until=until)


@router.post("/{run_id}/cancel", status_code=status.HTTP_202_ACCEPTED)
async def cancel_run(run_id: uuid.UUID, session: SessionDep) -> dict[str, str]:
    """Cancel an in-flight agent run. Only meaningful while it's still
    `pending`/`running` and only takes effect if it's executing in this
    process — cross-process cancellation isn't supported (single-instance
    self-hosted deploys only, per the project's local-first design)."""

    run = await session.get(Run, run_id)
    if run is None:
        raise AppError(code="run_not_found", detail="run not found", status_code=404)
    if run.status in ("completed", "failed", "cancelled"):
        raise AppError(
            code="run_already_terminal",
            detail=f"run is already {run.status}",
            status_code=409,
        )
    if not cancel_agent_run(run_id):
        raise AppError(
            code="run_not_cancellable",
            detail="run is not currently executing in this process",
            status_code=409,
        )
    return {"status": "cancelling"}


@router.get("/{run_id}", response_model=RunWithMessages)
async def get_run(run_id: uuid.UUID, session: SessionDep) -> RunWithMessages:
    run = await session.get(Run, run_id)
    if run is None:
        raise AppError(code="run_not_found", detail="run not found", status_code=404)

    stmt = (
        select(Message)
        .where(Message.run_id == run_id)
        .order_by(Message.created_at.asc())
    )
    result = await session.execute(stmt)
    messages = [MessageRead.model_validate(m) for m in result.scalars()]

    return RunWithMessages(
        **RunRead.model_validate(run).model_dump(),
        messages=messages,
    )


@router.get("/{run_id}/messages", response_model=list[MessageRead])
async def list_messages(run_id: uuid.UUID, session: SessionDep) -> list[MessageRead]:
    run = await session.get(Run, run_id)
    if run is None:
        raise AppError(code="run_not_found", detail="run not found", status_code=404)
    stmt = (
        select(Message)
        .where(Message.run_id == run_id)
        .order_by(Message.created_at.asc())
    )
    result = await session.execute(stmt)
    return [MessageRead.model_validate(m) for m in result.scalars()]


@router.get("/{run_id}/cost-summary")
async def run_cost_summary(run_id: uuid.UUID, session: SessionDep) -> dict[str, Any]:
    """Per-run roll-up: total tokens in/out and total latency from messages."""

    run = await session.get(Run, run_id)
    if run is None:
        raise AppError(code="run_not_found", detail="run not found", status_code=404)
    stmt = (
        select(
            func.coalesce(func.sum(Message.tokens_in), 0),
            func.coalesce(func.sum(Message.tokens_out), 0),
            func.coalesce(func.sum(Message.latency_ms), 0),
            func.count(Message.id),
        )
        .where(Message.run_id == run_id)
    )
    tokens_in, tokens_out, latency_ms, msg_count = (await session.execute(stmt)).one()
    return {
        "run_id": str(run_id),
        "tokens_in": int(tokens_in),
        "tokens_out": int(tokens_out),
        "latency_ms": int(latency_ms),
        "message_count": int(msg_count),
    }

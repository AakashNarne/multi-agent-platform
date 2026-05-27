from __future__ import annotations

import uuid

from fastapi import APIRouter
from sqlalchemy import select

from app.api.deps import SessionDep
from app.core.errors import AppError
from app.models import Message, Run
from app.schemas.run import MessageRead, RunRead, RunWithMessages

router = APIRouter(prefix="/runs", tags=["runs"])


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

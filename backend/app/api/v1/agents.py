from __future__ import annotations

import uuid
from datetime import UTC, datetime

from fastapi import APIRouter, status
from sqlalchemy import select

from app.agents.base import AgentSpec
from app.agents.runtime import AgentRuntime
from app.api.deps import SessionDep
from app.core.errors import AppError
from app.models import Agent as AgentModel
from app.models import Run
from app.schemas.agent import AgentCreate, AgentRead, AgentRunRequest, AgentRunResponse

router = APIRouter(prefix="/agents", tags=["agents"])


@router.post("", response_model=AgentRead, status_code=status.HTTP_201_CREATED)
async def create_agent(payload: AgentCreate, session: SessionDep) -> AgentRead:
    agent = AgentModel(
        name=payload.name,
        role=payload.role,
        goals=payload.goals,
        instructions=payload.instructions,
        tools=list(payload.tools),
        memory_config=dict(payload.memory_config),
        llm_config=dict(payload.llm_config),
    )
    session.add(agent)
    await session.commit()
    await session.refresh(agent)
    return AgentRead.model_validate(agent)


@router.get("", response_model=list[AgentRead])
async def list_agents(session: SessionDep) -> list[AgentRead]:
    stmt = select(AgentModel).order_by(AgentModel.created_at.desc())
    result = await session.execute(stmt)
    return [AgentRead.model_validate(a) for a in result.scalars()]


@router.get("/{agent_id}", response_model=AgentRead)
async def get_agent(agent_id: uuid.UUID, session: SessionDep) -> AgentRead:
    agent = await session.get(AgentModel, agent_id)
    if agent is None:
        raise AppError(code="agent_not_found", detail="agent not found", status_code=404)
    return AgentRead.model_validate(agent)


@router.post("/{agent_id}/run", response_model=AgentRunResponse)
async def run_agent(
    agent_id: uuid.UUID,
    payload: AgentRunRequest,
    session: SessionDep,
) -> AgentRunResponse:
    agent = await session.get(AgentModel, agent_id)
    if agent is None:
        raise AppError(code="agent_not_found", detail="agent not found", status_code=404)

    run = Run(
        type="agent",
        target_id=agent_id,
        status="pending",
        trigger_type="manual",
        input={"text": payload.input},
        created_at=datetime.now(UTC),
    )
    session.add(run)
    await session.flush()

    spec = AgentSpec.from_model(agent)
    runtime = AgentRuntime(session=session)
    result = await runtime.run(spec=spec, run_id=run.id, user_input=payload.input)

    await session.commit()

    return AgentRunResponse(
        run_id=result.run_id,
        status=result.status,
        output=result.output,
        tokens_in=result.tokens_in,
        tokens_out=result.tokens_out,
        error=result.error,
    )

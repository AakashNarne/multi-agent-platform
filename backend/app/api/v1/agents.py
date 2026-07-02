from __future__ import annotations

import uuid
from datetime import UTC, datetime

from fastapi import APIRouter, status
from sqlalchemy import select

from app.agents.base import AgentSpec
from app.agents.runtime import AgentRuntime
from app.api.deps import SessionDep
from app.core.config import settings
from app.core.errors import AppError
from app.llm import LLMMessage
from app.llm.factory import enabled_providers, known_providers
from app.models import Agent as AgentModel
from app.models import Run
from app.schemas.agent import (
    AgentCreate,
    AgentRead,
    AgentRunRequest,
    AgentRunResponse,
    AgentUpdate,
)
from app.workflows.events import RedisEventPublisher

router = APIRouter(prefix="/agents", tags=["agents"])


def validate_llm_config(llm_config: dict[str, object]) -> None:
    """Guard the agent-creation contract. An empty `llm_config` means "use the
    platform default (LLM_PROVIDER)" and always passes. A non-empty config must
    pin a known, currently-enabled provider plus a model — otherwise the agent
    would 500 at run time against an unreachable provider. Raises AppError(400)
    with a message the UI can show verbatim."""

    if not llm_config:
        return

    provider = llm_config.get("provider")
    if not isinstance(provider, str) or not provider:
        raise AppError(
            code="invalid_llm_config",
            detail=(
                "llm_config must include a 'provider' when non-empty. Leave it "
                "empty to use the platform default."
            ),
            status_code=400,
        )
    model = llm_config.get("model")
    if not isinstance(model, str) or not model:
        raise AppError(
            code="invalid_llm_config",
            detail=(
                f"llm_config pins provider '{provider}' but is missing a 'model'."
            ),
            status_code=400,
        )
    if provider not in known_providers():
        raise AppError(
            code="unknown_provider",
            detail=(
                f"unknown provider '{provider}' in llm_config. Known providers: "
                f"{', '.join(known_providers())}."
            ),
            status_code=400,
        )
    if provider not in enabled_providers():
        raise AppError(
            code="provider_not_enabled",
            detail=(
                f"provider '{provider}' is set in llm_config but is not currently "
                f"reachable/configured. Enabled providers: "
                f"{', '.join(enabled_providers())}. Leave llm_config empty to use "
                f"the platform default ('{settings.llm_provider}')."
            ),
            status_code=400,
        )


@router.post("", response_model=AgentRead, status_code=status.HTTP_201_CREATED)
async def create_agent(payload: AgentCreate, session: SessionDep) -> AgentRead:
    validate_llm_config(dict(payload.llm_config))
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


@router.patch("/{agent_id}", response_model=AgentRead)
async def update_agent(
    agent_id: uuid.UUID,
    payload: AgentUpdate,
    session: SessionDep,
) -> AgentRead:
    agent = await session.get(AgentModel, agent_id)
    if agent is None:
        raise AppError(code="agent_not_found", detail="agent not found", status_code=404)
    if payload.name is not None:
        agent.name = payload.name
    if payload.role is not None:
        agent.role = payload.role
    if payload.goals is not None:
        agent.goals = payload.goals
    if payload.instructions is not None:
        agent.instructions = payload.instructions
    if payload.tools is not None:
        agent.tools = list(payload.tools)
    if payload.memory_config is not None:
        agent.memory_config = dict(payload.memory_config)
    if payload.llm_config is not None:
        validate_llm_config(dict(payload.llm_config))
        agent.llm_config = dict(payload.llm_config)
    await session.commit()
    await session.refresh(agent)
    return AgentRead.model_validate(agent)


@router.delete("/{agent_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_agent(agent_id: uuid.UUID, session: SessionDep) -> None:
    """Delete an agent. Past runs / messages remain (they only carry the
    agent's id as a UUID — no FK to cascade — so history is preserved
    even though the agent itself is gone)."""

    agent = await session.get(AgentModel, agent_id)
    if agent is None:
        raise AppError(code="agent_not_found", detail="agent not found", status_code=404)
    await session.delete(agent)
    await session.commit()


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

    # Last 20 turns of context for multi-turn chat (cap keeps the prompt bounded).
    history = [
        LLMMessage(role=turn.role, content=turn.content)
        for turn in payload.history[-20:]
    ]

    spec = AgentSpec.from_model(agent)
    runtime = AgentRuntime(session=session, publisher=RedisEventPublisher())
    result = await runtime.run(
        spec=spec, run_id=run.id, user_input=payload.input, history=history
    )

    await session.commit()

    return AgentRunResponse(
        run_id=result.run_id,
        status=result.status,
        output=result.output,
        tokens_in=result.tokens_in,
        tokens_out=result.tokens_out,
        error=result.error,
    )

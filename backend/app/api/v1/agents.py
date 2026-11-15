from __future__ import annotations

import uuid
from typing import Any

from fastapi import APIRouter, status
from sqlalchemy import select

from app.agents.background import launch_agent_run
from app.agents.base import AgentSpec
from app.api.deps import SessionDep
from app.core.config import settings
from app.core.errors import AppError
from app.llm import LLMMessage
from app.llm.factory import enabled_providers, known_providers
from app.memory.store import MemoryStore
from app.models import Agent as AgentModel
from app.schemas.agent import (
    AgentCreate,
    AgentRead,
    AgentRunRequest,
    AgentRunResponse,
    AgentUpdate,
    MemoryRead,
)

router = APIRouter(prefix="/agents", tags=["agents"])


def validate_llm_config(cfg: dict[str, Any]) -> None:
    """Reject an agent's `llm_config` before it reaches the database.

    An empty dict means "use the platform default" and is always allowed. A
    pinned config must name both a provider and a model, and that provider must
    be one this install can actually reach — otherwise the mistake only surfaces
    much later, as a failed run.
    """

    provider = cfg.get("provider")
    model = cfg.get("model")
    if provider is None and model is None:
        # Nothing pinned. Other keys (temperature, max_tokens) tune the
        # platform default rather than redirecting the agent, so they need no
        # provider.
        return
    if not isinstance(provider, str) or not provider:
        raise AppError(
            code="invalid_llm_config",
            detail=(
                f"llm_config pins model '{model}' but is missing a 'provider'. "
                "Set both, or leave both unset to use the platform default."
            ),
            status_code=400,
        )
    if not isinstance(model, str) or not model:
        raise AppError(
            code="invalid_llm_config",
            detail=f"llm_config pins provider '{provider}' but is missing a 'model'.",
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
    validate_llm_config(payload.llm_config)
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
        validate_llm_config(payload.llm_config)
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
    """Create the run row, return its id immediately, execute in the
    background. Callers subscribe to `GET /api/v1/runs/{run_id}/events` (WS)
    to watch the reply stream in as `message.delta` events, then finalize on
    `run.completed` / `run.failed` — mirrors the workflow run endpoint."""

    agent = await session.get(AgentModel, agent_id)
    if agent is None:
        raise AppError(code="agent_not_found", detail="agent not found", status_code=404)

    # Last 20 turns of context for multi-turn chat (cap keeps the prompt bounded).
    history = [
        LLMMessage(role=turn.role, content=turn.content)
        for turn in payload.history[-20:]
    ]

    run = await launch_agent_run(
        session,
        spec=AgentSpec.from_model(agent),
        user_input=payload.input,
        history=history,
    )

    return AgentRunResponse(
        run_id=run.id,
        status=run.status,
        output="",
        tokens_in=0,
        tokens_out=0,
        error=None,
    )


@router.get("/{agent_id}/memories", response_model=list[MemoryRead])
async def list_agent_memories(
    agent_id: uuid.UUID, session: SessionDep, limit: int = 100,
) -> list[MemoryRead]:
    agent = await session.get(AgentModel, agent_id)
    if agent is None:
        raise AppError(code="agent_not_found", detail="agent not found", status_code=404)
    memories = await MemoryStore(session).all_for_agent(agent_id, limit=limit)
    return [
        MemoryRead(
            id=m.id, content=m.content, metadata=m.metadata_, created_at=m.created_at,
        )
        for m in memories
    ]


@router.delete("/{agent_id}/memories/{memory_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_agent_memory(
    agent_id: uuid.UUID, memory_id: uuid.UUID, session: SessionDep,
) -> None:
    agent = await session.get(AgentModel, agent_id)
    if agent is None:
        raise AppError(code="agent_not_found", detail="agent not found", status_code=404)
    deleted = await MemoryStore(session).delete(agent_id=agent_id, memory_id=memory_id)
    if not deleted:
        raise AppError(code="memory_not_found", detail="memory not found", status_code=404)
    await session.commit()


@router.delete("/{agent_id}/memories", status_code=status.HTTP_204_NO_CONTENT)
async def clear_agent_memories(agent_id: uuid.UUID, session: SessionDep) -> None:
    agent = await session.get(AgentModel, agent_id)
    if agent is None:
        raise AppError(code="agent_not_found", detail="agent not found", status_code=404)
    await MemoryStore(session).clear(agent_id)
    await session.commit()

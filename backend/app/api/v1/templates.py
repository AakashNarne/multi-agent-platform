from __future__ import annotations

import uuid

from fastapi import APIRouter, status
from sqlalchemy import select

from app.agents.background import launch_agent_run
from app.agents.base import AgentSpec
from app.agents.prebuilt import get_template, list_templates
from app.api.deps import SessionDep
from app.core.errors import AppError
from app.llm import LLMMessage
from app.models import Agent as AgentModel
from app.schemas.agent import AgentRead, AgentRunRequest, AgentRunResponse
from app.schemas.templates import AgentTemplate
from app.tools import get_tool

router = APIRouter(prefix="/agent-templates", tags=["agent-templates"])

# Namespace for deterministic per-template run target ids: "try" runs have no
# agents row, but runs.target_id is NOT NULL (and carries no FK), so we derive
# a stable UUID from the template id instead.
_TEMPLATE_NS = uuid.UUID("6ba7b810-9dad-11d1-80b4-00c04fd430c8")


def _require_template(template_id: str) -> AgentTemplate:
    template = get_template(template_id)
    if template is None:
        raise AppError(
            status_code=status.HTTP_404_NOT_FOUND,
            code="template_not_found",
            detail=f"unknown agent template '{template_id}'",
        )
    return template


def _registered_tools(template: AgentTemplate) -> list[str]:
    """Keep only tools that actually exist in this install's registry."""
    return [name for name in template.tools if get_tool(name) is not None]


@router.get("", response_model=list[AgentTemplate])
async def list_agent_templates() -> list[AgentTemplate]:
    """The first-party pre-built agent catalog ("agents by us")."""
    return list_templates()


@router.post(
    "/{template_id}/install",
    response_model=AgentRead,
    status_code=status.HTTP_201_CREATED,
)
async def install_agent_template(template_id: str, session: SessionDep) -> AgentRead:
    """Instantiate a pre-built template as a real, editable agent on this
    install. Idempotent: each template can be added at most once — repeat
    calls return the already-installed agent. Tier/model enforcement is the
    licensing layer's job (Phase 12); here we only materialise the agent."""
    template = _require_template(template_id)

    existing = await session.scalar(
        select(AgentModel).where(AgentModel.template_id == template_id)
    )
    if existing is not None:
        return AgentRead.model_validate(existing)

    agent = AgentModel(
        name=template.name,
        role=template.role,
        goals=template.goals,
        instructions=template.instructions,
        tools=_registered_tools(template),
        memory_config={},
        # A template may specify a preferred model; an empty llm_config still
        # inherits the install's default provider. Defensive copy so later edits
        # to the installed agent never leak back into the template registry.
        llm_config=dict(template.llm_config) if template.llm_config else {},
        template_id=template_id,
    )
    session.add(agent)
    await session.commit()
    await session.refresh(agent)
    return AgentRead.model_validate(agent)


@router.post("/{template_id}/try", response_model=AgentRunResponse)
async def try_agent_template(
    template_id: str,
    payload: AgentRunRequest,
    session: SessionDep,
) -> AgentRunResponse:
    """Chat with a pre-built template without installing it. Builds an
    ephemeral AgentSpec straight from the catalog — no agents row is
    created. The run itself is still recorded (target_id is a stable UUID
    derived from the template id)."""
    template = _require_template(template_id)

    history = [
        LLMMessage(role=turn.role, content=turn.content)
        for turn in payload.history[-20:]
    ]

    spec = AgentSpec(
        id=uuid.uuid5(_TEMPLATE_NS, f"agent-template:{template_id}"),
        name=template.name,
        role=template.role,
        goals=template.goals,
        instructions=template.instructions,
        tools=_registered_tools(template),
        # Carry the template's preferred model into the ephemeral spec.
        # AgentRuntime resolves the provider from spec.llm_config
        # (get_provider(spec.llm_config)), so no agents row is needed.
        llm_config=dict(template.llm_config),
        ephemeral=True,
    )
    run = await launch_agent_run(
        session,
        spec=spec,
        user_input=payload.input,
        history=history,
        busy_detail="this template preview already has a run in progress",
    )

    return AgentRunResponse(
        run_id=run.id,
        status=run.status,
        output="",
        tokens_in=0,
        tokens_out=0,
        error=None,
    )

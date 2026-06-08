from __future__ import annotations

from fastapi import APIRouter, status

from app.agents.prebuilt import get_template, list_templates
from app.api.deps import SessionDep
from app.core.errors import AppError
from app.models import Agent as AgentModel
from app.schemas.agent import AgentRead
from app.schemas.templates import AgentTemplate
from app.tools import get_tool

router = APIRouter(prefix="/agent-templates", tags=["agent-templates"])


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
    install. Tier/model enforcement is the licensing layer's job (Phase 12);
    here we only materialise the agent."""
    template = get_template(template_id)
    if template is None:
        raise AppError(
            status_code=status.HTTP_404_NOT_FOUND,
            code="template_not_found",
            detail=f"unknown agent template '{template_id}'",
        )

    # Keep only tools that actually exist in this install's registry.
    tools = [name for name in template.tools if get_tool(name) is not None]

    agent = AgentModel(
        name=template.name,
        role=template.role,
        goals=template.goals,
        instructions=template.instructions,
        tools=tools,
        memory_config={},
        # Empty llm_config inherits the install's default provider. The
        # template's model_tier is advisory metadata for the catalog UI.
        llm_config={},
    )
    session.add(agent)
    await session.commit()
    await session.refresh(agent)
    return AgentRead.model_validate(agent)

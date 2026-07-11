from __future__ import annotations

from fastapi import APIRouter

from app.core.config import settings
from app.llm.factory import default_model, enabled_providers
from app.schemas.agent import AgentConfigDefaults, ProviderOption, ToolInfo
from app.tools import list_tools

router = APIRouter(prefix="/agent-config", tags=["agent-config"])


@router.get("/defaults", response_model=AgentConfigDefaults)
async def get_agent_config_defaults() -> AgentConfigDefaults:
    """Defaults the create form renders with: the provider/model a new agent
    uses when `llm_config` is empty, the providers this install can use, and the
    registered tools."""

    provider = settings.llm_provider
    return AgentConfigDefaults(
        provider=provider,
        model=default_model(provider),
        enabled_providers=[
            ProviderOption(provider=p, model=default_model(p))
            for p in enabled_providers()
        ],
        tools=[ToolInfo(name=t.name, description=t.description) for t in list_tools()],
    )

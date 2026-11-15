from __future__ import annotations

from typing import Any, Literal

from pydantic import BaseModel, Field

Tier = Literal["free", "starter", "pro"]
ModelTier = Literal["basic", "standard", "premium"]


class AgentTemplate(BaseModel):
    """A first-party ("agents by us") pre-built agent the platform ships.
    `min_tier` / `model_tier` are metadata the licensing layer (Phase 12)
    enforces; the catalog itself is just data."""

    id: str
    name: str
    role: str
    goals: str
    instructions: str
    tools: list[str]
    category: str
    summary: str
    min_tier: Tier
    model_tier: ModelTier
    # Preferred LLM config for this template, e.g. {"model": "kimi-k2.6"}. Flows
    # through to both the installed agent's llm_config and the ephemeral "try it"
    # AgentSpec. Empty (the default) means inherit this install's default
    # provider — so templates that don't pin a model behave exactly as before.
    llm_config: dict[str, Any] = Field(default_factory=dict)

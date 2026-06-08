from __future__ import annotations

from typing import Literal

from pydantic import BaseModel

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

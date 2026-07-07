from __future__ import annotations

import uuid
from dataclasses import dataclass, field
from typing import Any

from app.models import Agent as AgentModel


@dataclass(slots=True)
class AgentSpec:
    """Snapshot of an agent row at run time. Decouples runtime from the ORM."""

    id: uuid.UUID
    name: str
    role: str
    goals: str
    instructions: str
    tools: list[str]
    memory_config: dict[str, Any] = field(default_factory=dict)
    llm_config: dict[str, Any] = field(default_factory=dict)
    # True for template "try it" runs: `id` is synthetic (no agents row), so
    # persisted messages must not reference it via the agent_id FK.
    ephemeral: bool = False

    @classmethod
    def from_model(cls, m: AgentModel) -> AgentSpec:
        tools_raw = m.tools or []
        tool_names: list[str] = [str(t) for t in tools_raw if isinstance(t, str)]
        return cls(
            id=m.id,
            name=m.name,
            role=m.role,
            goals=m.goals,
            instructions=m.instructions,
            tools=tool_names,
            memory_config=dict(m.memory_config or {}),
            llm_config=dict(m.llm_config or {}),
        )

    def system_prompt(self) -> str:
        parts = [f"You are {self.name}, acting as {self.role}."]
        if self.goals:
            parts.append(f"Your goals:\n{self.goals}")
        if self.instructions:
            parts.append(f"Instructions:\n{self.instructions}")
        if self.tools:
            parts.append(
                "You may call the following tools when helpful: " + ", ".join(self.tools) + "."
            )
        return "\n\n".join(parts)
